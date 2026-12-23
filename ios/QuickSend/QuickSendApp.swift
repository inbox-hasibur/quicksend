import SwiftUI
import WebKit

@main
struct QuickSendApp: App {
    var body: some Scene {
        WindowGroup {
            ContentView()
                .ignoresSafeArea()
        }
    }
}

struct ContentView: View {
    @StateObject private var serverHolder = ServerHolder()

    var body: some View {
        Group {
            if let url = serverHolder.url {
                QuickSendWebView(url: url)
            } else {
                ProgressView("Starting QuickSend...")
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
            }
        }
        .onAppear {
            serverHolder.start()
        }
    }
}

final class ServerHolder: ObservableObject {
    @Published var url: URL?
    private let server = LocalServer()

    func start() {
        guard url == nil else { return }
        server.start { [weak self] startedURL in
            DispatchQueue.main.async {
                self?.url = startedURL
            }
        }
    }

    deinit {
        server.stop()
    }
}

struct QuickSendWebView: UIViewRepresentable {
    let url: URL

    func makeCoordinator() -> Coordinator {
        Coordinator(originHost: url.host ?? "127.0.0.1")
    }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []

        let js = """
        window.quicksendNative = { platform: 'ios', isIos: true, isOfflineBundle: true, version: '1.0.0' };
        var __qsOrigFetch = window.fetch;
        if (__qsOrigFetch) {
          window.fetch = function(input, init) {
            var u = (typeof input === 'string') ? input : (input && input.url ? input.url : '');
            if (u && u.indexOf('/api/') === 0) {
              return __qsOrigFetch.call(this, 'https://quicksend.vercel.app' + u, init);
            }
            return __qsOrigFetch.call(this, input, init);
          };
        }
        """
        let script = WKUserScript(source: js, injectionTime: .atDocumentStart, forMainFrameOnly: true)
        config.userContentController.addUserScript(script)

        let webView = WKWebView(frame: .zero, configuration: config)
        webView.navigationDelegate = context.coordinator
        webView.uiDelegate = context.coordinator
        webView.allowsBackForwardNavigationGestures = true
        webView.load(URLRequest(url: url))
        return webView
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}

    final class Coordinator: NSObject, WKNavigationDelegate, WKUIDelegate {
        let originHost: String

        init(originHost: String) {
            self.originHost = originHost
        }

        func webView(
            _ webView: WKWebView,
            decidePolicyFor navigationAction: WKNavigationAction,
            decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
        ) {
            guard let target = navigationAction.request.url else {
                decisionHandler(.allow)
                return
            }
            if target.host == originHost {
                decisionHandler(.allow)
                return
            }
            if let scheme = target.scheme?.lowercased(), scheme == "http" || scheme == "https" {
                UIApplication.shared.open(target)
                decisionHandler(.cancel)
                return
            }
            decisionHandler(.allow)
        }

        @available(iOS 15.0, *)
        func webView(
            _ webView: WKWebView,
            requestMediaCapturePermissionFor origin: WKSecurityOrigin,
            initiatedByFrame frame: WKFrameInfo,
            type: WKMediaCaptureType,
            decisionHandler: @escaping (WKPermissionDecision) -> Void
        ) {
            if origin.host == originHost {
                decisionHandler(.grant)
            } else {
                decisionHandler(.prompt)
            }
        }
    }
}
