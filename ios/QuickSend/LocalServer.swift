import Foundation
import Network

/// Tiny zero-dependency loopback HTTP server serving bundled QuickSend offline assets on 127.0.0.1.
/// Using http://127.0.0.1 gives WKWebView a secure context for Camera, Web Crypto, Audio, and localStorage.
final class LocalServer {
    private var listener: NWListener?
    private let wwwRoot: URL
    private let queue = DispatchQueue(label: "com.quicksend.localserver", qos: .userInitiated)
    private(set) var port: UInt16 = 0

    private static let mimeTypes: [String: String] = [
        "html": "text/html; charset=utf-8",
        "htm": "text/html; charset=utf-8",
        "js": "application/javascript; charset=utf-8",
        "mjs": "application/javascript; charset=utf-8",
        "css": "text/css; charset=utf-8",
        "json": "application/json; charset=utf-8",
        "webmanifest": "application/manifest+json; charset=utf-8",
        "svg": "image/svg+xml",
        "png": "image/png",
        "jpg": "image/jpeg",
        "jpeg": "image/jpeg",
        "gif": "image/gif",
        "webp": "image/webp",
        "ico": "image/x-icon",
        "woff": "font/woff",
        "woff2": "font/woff2",
        "ttf": "font/ttf",
        "txt": "text/plain; charset=utf-8",
    ]

    init() {
        if let bundleURL = Bundle.main.url(forResource: "www", withExtension: nil) {
            self.wwwRoot = bundleURL
        } else {
            self.wwwRoot = Bundle.main.bundleURL
        }
    }

    func start(completion: @escaping (URL?) -> Void) {
        let params = NWParameters.tcp
        params.requiredLocalEndpoint = NWEndpoint.hostPort(host: .ipv4(.loopback), port: .any)

        do {
            let listener = try NWListener(using: params)
            self.listener = listener
            var finished = false

            listener.stateUpdateHandler = { [weak self] state in
                guard let self = self, !finished else { return }
                switch state {
                case .ready:
                    if let p = listener.port?.rawValue {
                        self.port = p
                        finished = true
                        completion(URL(string: "http://127.0.0.1:\(p)/"))
                    }
                case .failed:
                    finished = true
                    completion(nil)
                default:
                    break
                }
            }

            listener.newConnectionHandler = { [weak self] conn in
                self?.handle(connection: conn)
            }

            listener.start(queue: queue)
        } catch {
            completion(nil)
        }
    }

    func stop() {
        listener?.cancel()
        listener = nil
    }

    private func handle(connection: NWConnection) {
        connection.start(queue: queue)
        connection.receive(minimumIncompleteLength: 1, maximumLength: 65536) { [weak self] data, _, _, error in
            guard let self = self, error == nil, let data = data,
                  let requestText = String(data: data, encoding: .utf8) else {
                connection.cancel()
                return
            }

            let firstLine = requestText.components(separatedBy: "\r\n").first ?? ""
            let parts = firstLine.components(separatedBy: " ")
            let rawPath = parts.count >= 2 ? parts[1] : "/"
            let pathOnly = rawPath.components(separatedBy: "?").first ?? "/"

            if pathOnly.hasPrefix("/api/") {
                self.sendResponse(
                    connection: connection,
                    status: "503 Service Unavailable",
                    contentType: "application/json; charset=utf-8",
                    body: Data("{\"error\":\"Offline bundle - use live web app for remote API\"}".utf8)
                )
                return
            }

            if let fileURL = self.resolveFile(path: pathOnly),
               let fileData = try? Data(contentsOf: fileURL) {
                let ext = fileURL.pathExtension.lowercased()
                let mime = Self.mimeTypes[ext] ?? "application/octet-stream"
                self.sendResponse(connection: connection, status: "200 OK", contentType: mime, body: fileData)
            } else {
                self.sendResponse(
                    connection: connection,
                    status: "404 Not Found",
                    contentType: "text/plain; charset=utf-8",
                    body: Data("Not Found".utf8)
                )
            }
        }
    }

    private func resolveFile(path: String) -> URL? {
        guard let decoded = path.removingPercentEncoding, !decoded.contains("..") else {
            return nil
        }
        var clean = decoded
        if clean.hasPrefix("/") {
            clean.removeFirst()
        }

        let candidates: [String]
        if clean.isEmpty {
            candidates = ["index.html"]
        } else if clean.hasSuffix("/") {
            candidates = [clean + "index.html", "index.html"]
        } else if (clean as NSString).pathExtension != "" {
            candidates = [clean]
        } else {
            candidates = [clean + "/index.html", clean + ".html", clean, "index.html"]
        }

        let fm = FileManager.default
        let rootStd = wwwRoot.standardizedFileURL.path
        for rel in candidates {
            let candidate = wwwRoot.appendingPathComponent(rel).standardizedFileURL
            if !candidate.path.hasPrefix(rootStd) { continue }
            var isDir: ObjCBool = false
            if fm.fileExists(atPath: candidate.path, isDirectory: &isDir), !isDir.boolValue {
                return candidate
            }
        }
        return nil
    }

    private func sendResponse(connection: NWConnection, status: String, contentType: String, body: Data) {
        let header = "HTTP/1.1 \(status)\r\nContent-Type: \(contentType)\r\nContent-Length: \(body.count)\r\nCache-Control: no-cache\r\nConnection: close\r\n\r\n"
        var payload = Data(header.utf8)
        payload.append(body)
        connection.send(content: payload, completion: .contentProcessed { _ in
            connection.cancel()
        })
    }
}
