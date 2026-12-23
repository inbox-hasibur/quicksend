package com.quicksend.app;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.AssetManager;
import android.content.res.Configuration;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.View;
import android.view.Window;
import android.webkit.DownloadListener;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

public class MainActivity extends Activity {

    private static final String APP_HOST = "appassets.androidplatform.net";
    private static final String APP_ORIGIN = "https://" + APP_HOST;
    private static final String REMOTE_API_BASE = "https://quicksend.vercel.app";
    private static final String ASSET_PREFIX = "www/";

    private static final int REQ_FILE_CHOOSER = 1001;
    private static final int REQ_WEB_PERMISSIONS = 1002;
    private static final int REQ_STORAGE_WRITE = 1003;

    private WebView webView;
    private ValueCallback<Uri[]> filePathCallback;
    private PermissionRequest pendingWebPermission;
    private String pendingSaveName;
    private String pendingSaveMime;
    private byte[] pendingSaveBytes;

    private static final Map<String, String> MIME_TYPES = new HashMap<>();
    static {
        MIME_TYPES.put("html", "text/html");
        MIME_TYPES.put("htm", "text/html");
        MIME_TYPES.put("js", "application/javascript");
        MIME_TYPES.put("mjs", "application/javascript");
        MIME_TYPES.put("css", "text/css");
        MIME_TYPES.put("json", "application/json");
        MIME_TYPES.put("webmanifest", "application/manifest+json");
        MIME_TYPES.put("svg", "image/svg+xml");
        MIME_TYPES.put("png", "image/png");
        MIME_TYPES.put("jpg", "image/jpeg");
        MIME_TYPES.put("jpeg", "image/jpeg");
        MIME_TYPES.put("gif", "image/gif");
        MIME_TYPES.put("webp", "image/webp");
        MIME_TYPES.put("ico", "image/x-icon");
        MIME_TYPES.put("woff", "font/woff");
        MIME_TYPES.put("woff2", "font/woff2");
        MIME_TYPES.put("ttf", "font/ttf");
        MIME_TYPES.put("txt", "text/plain");
        MIME_TYPES.put("map", "application/json");
    }

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        applySystemBars();

        webView = new WebView(this);
        setContentView(webView);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSupportMultipleWindows(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);

        webView.addJavascriptInterface(new NativeBridge(), "QuickSendAndroid");

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (uri != null && APP_HOST.equalsIgnoreCase(uri.getHost())) {
                    String path = uri.getPath();
                    if (path == null || path.isEmpty()) {
                        path = "/";
                    }
                    // Route /api/* calls to live backend when online (offline modes never call /api/*)
                    if (path.startsWith("/api/")) {
                        return proxyApiRequest(request, path, uri.getEncodedQuery());
                    }
                    return serveLocalAsset(path);
                }
                return super.shouldInterceptRequest(view, request);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (uri == null) return false;
                String scheme = uri.getScheme() != null ? uri.getScheme().toLowerCase(Locale.US) : "";
                if ("https".equals(scheme) && APP_HOST.equalsIgnoreCase(uri.getHost())) {
                    return false;
                }
                if ("intent".equals(scheme) || "android-app".equals(scheme)) {
                    try {
                        Intent intent = Intent.parseUri(uri.toString(), Intent.URI_INTENT_SCHEME);
                        startActivity(intent);
                    } catch (Exception ignored) {
                        Toast.makeText(MainActivity.this, "Cannot open device settings.", Toast.LENGTH_SHORT).show();
                    }
                    return true;
                }
                if ("http".equals(scheme) || "https".equals(scheme) || "mailto".equals(scheme) || "tel".equals(scheme)) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, uri));
                    } catch (Exception ignored) {
                        // Ignore if no handler available
                    }
                    return true;
                }
                return false;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                injectNativeHelpers(view);
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                runOnUiThread(() -> handleWebPermissionRequest(request));
            }

            @Override
            public boolean onShowFileChooser(
                    WebView webView,
                    ValueCallback<Uri[]> callback,
                    FileChooserParams params
            ) {
                if (filePathCallback != null) {
                    filePathCallback.onReceiveValue(null);
                }
                filePathCallback = callback;

                Intent intent = params != null ? params.createIntent() : new Intent(Intent.ACTION_GET_CONTENT);
                if (params == null) {
                    intent.addCategory(Intent.CATEGORY_OPENABLE);
                    intent.setType("*/*");
                }
                intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                try {
                    startActivityForResult(Intent.createChooser(intent, "Select file"), REQ_FILE_CHOOSER);
                } catch (Exception e) {
                    filePathCallback = null;
                    Toast.makeText(MainActivity.this, "File picker unavailable.", Toast.LENGTH_SHORT).show();
                    return false;
                }
                return true;
            }
        });

        webView.setDownloadListener(new DownloadListener() {
            @Override
            public void onDownloadStart(String url, String userAgent, String contentDisposition, String mimeType, long contentLength) {
                if (url != null && url.startsWith("data:")) {
                    handleDataUrlDownload(url, contentDisposition, mimeType);
                } else if (url != null && url.startsWith("blob:")) {
                    String safeUrl = url.replace("'", "\\'");
                    String guessed = URLUtil.guessFileName(url, contentDisposition, mimeType).replace("'", "\\'");
                    webView.evaluateJavascript("window.__qsDownloadBlob && window.__qsDownloadBlob('" + safeUrl + "', '" + guessed + "')", null);
                } else if (url != null) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
                    } catch (Exception ignored) {
                    }
                }
            }
        });

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState);
        } else {
            webView.loadUrl(APP_ORIGIN + "/");
        }
    }

    private void applySystemBars() {
        boolean isDark = (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK)
                == Configuration.UI_MODE_NIGHT_YES;
        int bgColor = isDark ? Color.parseColor("#0D0F14") : Color.parseColor("#ECEEF1");
        Window window = getWindow();
        window.setStatusBarColor(bgColor);
        window.setNavigationBarColor(bgColor);
        View decor = window.getDecorView();
        int flags = decor.getSystemUiVisibility();
        if (isDark) {
            flags &= ~View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
        } else {
            flags |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
        }
        decor.setSystemUiVisibility(flags);
    }

    private void injectNativeHelpers(WebView view) {
        String js = "(function(){"
                + "if(window.__qsAndroidReady)return;window.__qsAndroidReady=true;"
                + "window.quicksendNative={platform:'android',isAndroid:true,isOfflineBundle:true,version:'1.0.0'};"
                + "var origFetch=window.fetch;"
                + "if(origFetch){window.fetch=function(input,init){"
                + "var u=(typeof input==='string')?input:(input&&input.url?input.url:'');"
                + "if(u&&u.indexOf('/api/')===0){return origFetch.call(this,'" + REMOTE_API_BASE + "'+u,init);}"
                + "return origFetch.call(this,input,init);"
                + "};}"
                + "window.__qsDownloadBlob=function(blobUrl,filename){"
                + "fetch(blobUrl).then(function(r){return r.blob();}).then(function(b){"
                + "var reader=new FileReader();"
                + "reader.onloadend=function(){"
                + "if(window.QuickSendAndroid&&reader.result){"
                + "window.QuickSendAndroid.saveBase64(String(reader.result),filename||'download',b.type||'application/octet-stream');"
                + "}};"
                + "reader.readAsDataURL(b);"
                + "}).catch(function(){});"
                + "};"
                + "document.addEventListener('click',function(e){"
                + "var el=e.target;"
                + "while(el&&el.tagName!=='A'){el=el.parentElement;}"
                + "if(!el)return;"
                + "var href=el.getAttribute('href')||'';"
                + "var dl=el.getAttribute('download');"
                + "if(dl!==null&&(href.indexOf('blob:')===0||href.indexOf('data:')===0)){"
                + "e.preventDefault();e.stopPropagation();"
                + "if(href.indexOf('data:')===0){"
                + "window.QuickSendAndroid&&window.QuickSendAndroid.saveBase64(href,dl||'quicksend-file','application/octet-stream');"
                + "}else{window.__qsDownloadBlob(href,dl||'quicksend-file');}"
                + "}"
                + "},true);"
                + "})();";
        view.evaluateJavascript(js, null);
    }

    private WebResourceResponse serveLocalAsset(String rawPath) {
        String cleanPath = rawPath;
        if (cleanPath.startsWith("/")) {
            cleanPath = cleanPath.substring(1);
        }
        // Prevent path traversal
        if (cleanPath.contains("..")) {
            return new WebResourceResponse("text/plain", "UTF-8", 403, "Forbidden", null,
                    new ByteArrayInputStream(new byte[0]));
        }

        AssetManager assets = getAssets();
        String[] candidates;
        if (cleanPath.isEmpty()) {
            candidates = new String[]{"index.html"};
        } else if (cleanPath.endsWith("/")) {
            candidates = new String[]{cleanPath + "index.html", "index.html"};
        } else if (cleanPath.contains(".")) {
            candidates = new String[]{cleanPath};
        } else {
            candidates = new String[]{cleanPath + "/index.html", cleanPath + ".html", cleanPath, "index.html"};
        }

        for (String candidate : candidates) {
            try {
                InputStream stream = assets.open(ASSET_PREFIX + candidate);
                String mime = getMimeType(candidate);
                Map<String, String> headers = new HashMap<>();
                headers.put("Cache-Control", "no-cache");
                headers.put("Access-Control-Allow-Origin", APP_ORIGIN);
                return new WebResourceResponse(mime, "UTF-8", 200, "OK", headers, stream);
            } catch (IOException ignored) {
                // Try next candidate
            }
        }

        return new WebResourceResponse(
                "text/plain",
                "UTF-8",
                404,
                "Not Found",
                null,
                new ByteArrayInputStream("Not Found".getBytes(StandardCharsets.UTF_8))
        );
    }

    private WebResourceResponse proxyApiRequest(WebResourceRequest request, String path, String query) {
        String method = request.getMethod() != null ? request.getMethod() : "GET";
        if (!"GET".equalsIgnoreCase(method) && !"HEAD".equalsIgnoreCase(method)) {
            return offlineJsonResponse();
        }
        String target = REMOTE_API_BASE + path + (query != null && !query.isEmpty() ? "?" + query : "");
        try {
            HttpURLConnection conn = (HttpURLConnection) new URL(target).openConnection();
            conn.setRequestMethod(method);
            conn.setConnectTimeout(6000);
            conn.setReadTimeout(12000);
            int code = conn.getResponseCode();
            InputStream stream = code >= 400 ? conn.getErrorStream() : conn.getInputStream();
            if (stream == null) {
                stream = new ByteArrayInputStream(new byte[0]);
            }
            String contentType = conn.getContentType();
            String mime = contentType != null ? contentType.split(";")[0].trim() : "application/json";
            Map<String, String> headers = new HashMap<>();
            headers.put("Access-Control-Allow-Origin", "*");
            headers.put("Cache-Control", "no-store");
            return new WebResourceResponse(mime, "UTF-8", code, "OK", headers, stream);
        } catch (IOException e) {
            return offlineJsonResponse();
        }
    }

    private WebResourceResponse offlineJsonResponse() {
        byte[] body = "{\"error\":\"Offline - network unavailable\"}".getBytes(StandardCharsets.UTF_8);
        Map<String, String> headers = new HashMap<>();
        headers.put("Cache-Control", "no-store");
        return new WebResourceResponse("application/json", "UTF-8", 503, "Service Unavailable", headers,
                new ByteArrayInputStream(body));
    }

    private String getMimeType(String filename) {
        int dot = filename.lastIndexOf('.');
        if (dot >= 0 && dot < filename.length() - 1) {
            String ext = filename.substring(dot + 1).toLowerCase(Locale.US);
            String mapped = MIME_TYPES.get(ext);
            if (mapped != null) return mapped;
        }
        return "application/octet-stream";
    }

    private void handleWebPermissionRequest(PermissionRequest request) {
        List<String> needed = new ArrayList<>();
        for (String res : request.getResources()) {
            if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(res)) {
                if (checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
                    needed.add(Manifest.permission.CAMERA);
                }
            } else if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(res)) {
                if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                    needed.add(Manifest.permission.RECORD_AUDIO);
                }
            }
        }
        if (needed.isEmpty()) {
            request.grant(request.getResources());
        } else {
            pendingWebPermission = request;
            requestPermissions(needed.toArray(new String[0]), REQ_WEB_PERMISSIONS);
        }
    }

    private void handleDataUrlDownload(String dataUrl, String contentDisposition, String mimeType) {
        String filename = URLUtil.guessFileName("quicksend-file", contentDisposition, mimeType);
        saveBase64Data(dataUrl, filename, mimeType);
    }

    private void saveBase64Data(String dataUrl, String filename, String fallbackMime) {
        try {
            String mime = fallbackMime != null && !fallbackMime.isEmpty() ? fallbackMime : "application/octet-stream";
            String base64Part = dataUrl;
            if (dataUrl.startsWith("data:")) {
                int comma = dataUrl.indexOf(',');
                if (comma < 0) return;
                String meta = dataUrl.substring(5, comma);
                if (meta.contains(";")) {
                    String metaMime = meta.split(";")[0];
                    if (!metaMime.isEmpty()) mime = metaMime;
                }
                base64Part = dataUrl.substring(comma + 1);
            }
            byte[] bytes = Base64.decode(base64Part, Base64.DEFAULT);
            String cleanName = sanitizeFilename(filename);

            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q &&
                    checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED) {
                pendingSaveName = cleanName;
                pendingSaveMime = mime;
                pendingSaveBytes = bytes;
                requestPermissions(new String[]{Manifest.permission.WRITE_EXTERNAL_STORAGE}, REQ_STORAGE_WRITE);
                return;
            }
            writeToDownloads(cleanName, mime, bytes);
        } catch (Exception e) {
            runOnUiThread(() -> Toast.makeText(MainActivity.this, "Failed to save file.", Toast.LENGTH_SHORT).show());
        }
    }

    private void writeToDownloads(String filename, String mime, byte[] bytes) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentResolver resolver = getContentResolver();
                ContentValues values = new ContentValues();
                values.put(MediaStore.Downloads.DISPLAY_NAME, filename);
                values.put(MediaStore.Downloads.MIME_TYPE, mime);
                values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/QuickSend");
                Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                if (uri == null) throw new IOException("Cannot create download entry");
                try (OutputStream out = resolver.openOutputStream(uri)) {
                    if (out == null) throw new IOException("Cannot open output stream");
                    out.write(bytes);
                }
            } else {
                File dir = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), "QuickSend");
                if (!dir.exists()) dir.mkdirs();
                File file = new File(dir, filename);
                try (FileOutputStream out = new FileOutputStream(file)) {
                    out.write(bytes);
                }
            }
            final String savedLabel = "Saved to Downloads/QuickSend/" + filename;
            runOnUiThread(() -> Toast.makeText(MainActivity.this, savedLabel, Toast.LENGTH_LONG).show());
        } catch (Exception e) {
            runOnUiThread(() -> Toast.makeText(MainActivity.this, "Could not save file: " + e.getMessage(), Toast.LENGTH_SHORT).show());
        }
    }

    private String sanitizeFilename(String name) {
        if (name == null || name.trim().isEmpty()) return "quicksend-file";
        return name.replaceAll("[\\\\/:*?\"<>|]", "_").trim();
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_WEB_PERMISSIONS && pendingWebPermission != null) {
            boolean allGranted = grantResults.length > 0;
            for (int r : grantResults) {
                if (r != PackageManager.PERMISSION_GRANTED) allGranted = false;
            }
            if (allGranted) {
                pendingWebPermission.grant(pendingWebPermission.getResources());
            } else {
                pendingWebPermission.deny();
                Toast.makeText(this, "Permission required for camera or microphone.", Toast.LENGTH_SHORT).show();
            }
            pendingWebPermission = null;
        } else if (requestCode == REQ_STORAGE_WRITE && pendingSaveBytes != null) {
            if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
                writeToDownloads(pendingSaveName, pendingSaveMime, pendingSaveBytes);
            } else {
                Toast.makeText(this, "Storage permission denied.", Toast.LENGTH_SHORT).show();
            }
            pendingSaveBytes = null;
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_FILE_CHOOSER && filePathCallback != null) {
            Uri[] results = null;
            if (resultCode == Activity.RESULT_OK && data != null) {
                ClipData clipData = data.getClipData();
                if (clipData != null && clipData.getItemCount() > 0) {
                    results = new Uri[clipData.getItemCount()];
                    for (int i = 0; i < clipData.getItemCount(); i++) {
                        results[i] = clipData.getItemAt(i).getUri();
                    }
                } else if (data.getData() != null) {
                    results = new Uri[]{data.getData()};
                }
            }
            filePathCallback.onReceiveValue(results);
            filePathCallback = null;
        }
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        if (webView != null) {
            webView.saveState(outState);
        }
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }

    public class NativeBridge {
        @JavascriptInterface
        public void saveBase64(String dataUrl, String filename, String mimeType) {
            saveBase64Data(dataUrl, filename, mimeType);
        }

        @JavascriptInterface
        public void showToast(String message) {
            runOnUiThread(() -> Toast.makeText(MainActivity.this, message, Toast.LENGTH_SHORT).show());
        }
    }
}
