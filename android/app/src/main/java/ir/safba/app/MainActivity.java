package ir.safba.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewConfiguration;
import android.view.Window;
import android.view.WindowManager;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.webkit.WebSettings;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.ValueCallback;
import android.widget.Toast;
import android.provider.MediaStore;

import java.io.File;
import java.io.IOException;

public class MainActivity extends Activity {
    private static final String BASE_URL = "https://safba.ir/?app=android&v=1.8";
    private static final int FILE_CHOOSER_REQUEST_CODE = 1001;
    private static final double OFFICE_LATITUDE = 35.772351;
    private static final double OFFICE_LONGITUDE = 51.360707;
    private static final String OFFICE_LABEL = "سافبا - مجتمع آریا";
    private static final int SAFBA_NAVY = Color.rgb(7, 21, 41);
    private static final int SAFBA_GOLD = Color.rgb(245, 166, 35);
    private static final long MIN_SPLASH_DURATION_MS = 1500L;
    private WebView webView;
    private FrameLayout splashView;
    private ValueCallback<Uri[]> filePathCallback;
    private Uri cameraImageUri;
    private float pullStartY = -1f;
    private boolean pullRefreshReady = false;
    private long splashStartedAt;
    private final Handler handler = new Handler(Looper.getMainLooper());

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        Window window = getWindow();
        window.setStatusBarColor(Color.BLACK);
        window.setNavigationBarColor(Color.BLACK);
        window.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(SAFBA_NAVY);
        root.setLayoutParams(new ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));

        webView = new WebView(this);
        webView.setLayoutDirection(WebView.LAYOUT_DIRECTION_RTL);
        webView.setLayoutParams(new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));
        splashStartedAt = System.currentTimeMillis();

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return openExternalActionIfNeeded(request.getUrl().toString());
            }

            @Override
            @SuppressWarnings("deprecation")
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return openExternalActionIfNeeded(url);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                hideSplashWhenReady();
            }
        });
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView webView, ValueCallback<Uri[]> filePathCallback, FileChooserParams fileChooserParams) {
                if (MainActivity.this.filePathCallback != null) {
                    MainActivity.this.filePathCallback.onReceiveValue(null);
                }
                MainActivity.this.filePathCallback = filePathCallback;

                Intent fileIntent = new Intent(Intent.ACTION_GET_CONTENT);
                fileIntent.addCategory(Intent.CATEGORY_OPENABLE);
                fileIntent.setType("*/*");
                fileIntent.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"image/*", "application/pdf"});

                Intent cameraIntent = createCameraIntent();
                Intent chooser = Intent.createChooser(fileIntent, "بارگذاری قبض");
                if (cameraIntent != null) {
                    chooser.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[]{cameraIntent});
                }
                try {
                    startActivityForResult(chooser, FILE_CHOOSER_REQUEST_CODE);
                } catch (ActivityNotFoundException exception) {
                    MainActivity.this.filePathCallback = null;
                    MainActivity.this.cameraImageUri = null;
                    filePathCallback.onReceiveValue(null);
                    Toast.makeText(MainActivity.this, "برنامه‌ای برای انتخاب فایل پیدا نشد.", Toast.LENGTH_LONG).show();
                }
                return true;
            }
        });

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        settings.setUseWideViewPort(false);
        settings.setLoadWithOverviewMode(false);
        settings.setTextZoom(100);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        webView.addJavascriptInterface(new SafbaAndroidBridge(), "SafbaAndroid");
        webView.clearCache(true);
        setupPullToRefresh();

        root.addView(webView);
        splashView = createSplashView();
        root.addView(splashView);
        root.setOnApplyWindowInsetsListener((view, insets) -> {
            int top = insets.getSystemWindowInsetTop();
            int bottom = insets.getSystemWindowInsetBottom();
            view.setPadding(0, top, 0, bottom);
            return insets;
        });

        setContentView(root);
        webView.loadUrl(BASE_URL);
        handler.postDelayed(this::hideSplashWhenReady, 2500L);
    }

    private Intent createCameraIntent() {
        Intent cameraIntent = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
        if (cameraIntent.resolveActivity(getPackageManager()) == null) return null;

        try {
            File cameraDir = new File(getCacheDir(), "camera");
            if (!cameraDir.exists() && !cameraDir.mkdirs()) return null;
            File imageFile = File.createTempFile("safba-bill-", ".jpg", cameraDir);
            cameraImageUri = Uri.parse("content://" + getPackageName() + ".fileprovider/camera/" + imageFile.getName());
            cameraIntent.putExtra(MediaStore.EXTRA_OUTPUT, cameraImageUri);
            cameraIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
            return cameraIntent;
        } catch (IOException exception) {
            cameraImageUri = null;
            return null;
        }
    }

    private void setupPullToRefresh() {
        final int threshold = ViewConfiguration.get(this).getScaledTouchSlop() * 12;
        webView.setOnTouchListener((view, event) -> {
            switch (event.getActionMasked()) {
                case MotionEvent.ACTION_DOWN:
                    pullStartY = webView.getScrollY() <= 0 ? event.getY() : -1f;
                    pullRefreshReady = false;
                    break;
                case MotionEvent.ACTION_MOVE:
                    if (pullStartY >= 0f && webView.getScrollY() <= 0 && event.getY() - pullStartY > threshold) {
                        pullRefreshReady = true;
                    }
                    break;
                case MotionEvent.ACTION_UP:
                case MotionEvent.ACTION_CANCEL:
                    if (pullRefreshReady && webView.getScrollY() <= 0) {
                        Toast.makeText(this, "در حال به‌روزرسانی صفحه...", Toast.LENGTH_SHORT).show();
                        webView.reload();
                    }
                    pullStartY = -1f;
                    pullRefreshReady = false;
                    break;
                default:
                    break;
            }
            return false;
        });
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != FILE_CHOOSER_REQUEST_CODE || filePathCallback == null) return;

        Uri[] results = null;
        if (resultCode == RESULT_OK) {
            Uri uri = data != null ? data.getData() : null;
            if (uri == null) uri = cameraImageUri;
            if (uri != null) {
                results = new Uri[]{uri};
            }
        }
        filePathCallback.onReceiveValue(results);
        filePathCallback = null;
        cameraImageUri = null;
    }

    private boolean openExternalActionIfNeeded(String url) {
        if (url == null) return false;

        Uri uri = Uri.parse(url);
        String scheme = uri.getScheme();

        if ("tel".equalsIgnoreCase(scheme)) {
            Intent dialIntent = new Intent(Intent.ACTION_DIAL, uri);
            try {
                startActivity(dialIntent);
            } catch (ActivityNotFoundException exception) {
                Toast.makeText(this, "برنامه شماره‌گیر روی دستگاه پیدا نشد.", Toast.LENGTH_LONG).show();
            }
            return true;
        }

        String host = uri.getHost();
        boolean isMapUrl = "geo".equalsIgnoreCase(scheme)
                || "google.navigation".equalsIgnoreCase(scheme)
                || (host != null && (
                        host.equalsIgnoreCase("maps.google.com")
                                || host.equalsIgnoreCase("www.google.com")
                                || host.equalsIgnoreCase("google.com")
                                || host.endsWith(".google.com")
                ) && uri.getPath() != null && uri.getPath().contains("/maps"));

        if (!isMapUrl) return false;

        String location = OFFICE_LATITUDE + "," + OFFICE_LONGITUDE;
        Uri mapUri = Uri.parse("geo:" + location + "?q=" + Uri.encode(location + "(" + OFFICE_LABEL + ")"));
        Intent mapIntent = new Intent(Intent.ACTION_VIEW, mapUri);
        Intent chooser = Intent.createChooser(mapIntent, "انتخاب نرم‌افزار نقشه");

        try {
            startActivity(chooser);
        } catch (ActivityNotFoundException exception) {
            Toast.makeText(this, "نرم‌افزار نقشه‌ای روی دستگاه پیدا نشد.", Toast.LENGTH_LONG).show();
        }
        return true;
    }

    private final class SafbaAndroidBridge {
        @JavascriptInterface
        public void printReport() {
            runOnUiThread(MainActivity.this::startPrintJob);
        }
    }

    private void startPrintJob() {
        if (webView == null) return;

        PrintManager printManager = (PrintManager) getSystemService(Context.PRINT_SERVICE);
        if (printManager == null) {
            Toast.makeText(this, "سرویس چاپ در دستگاه در دسترس نیست.", Toast.LENGTH_LONG).show();
            return;
        }

        PrintDocumentAdapter printAdapter = webView.createPrintDocumentAdapter("گزارش صرفه‌جویی سافبا");
        PrintAttributes attributes = new PrintAttributes.Builder()
                .setMediaSize(PrintAttributes.MediaSize.ISO_A4)
                .setColorMode(PrintAttributes.COLOR_MODE_COLOR)
                .build();
        printManager.print("گزارش صرفه‌جویی سافبا", printAdapter, attributes);
    }

    private FrameLayout createSplashView() {
        FrameLayout splash = new FrameLayout(this);
        splash.setBackgroundColor(SAFBA_NAVY);
        splash.setClickable(true);
        splash.setLayoutParams(new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));

        LinearLayout content = new LinearLayout(this);
        content.setOrientation(LinearLayout.VERTICAL);
        content.setGravity(Gravity.CENTER);
        content.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        int sidePadding = Math.round(28 * getResources().getDisplayMetrics().density);
        content.setPadding(sidePadding, 0, sidePadding, 0);
        FrameLayout.LayoutParams contentParams = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT,
                Gravity.CENTER
        );

        ImageView logo = new ImageView(this);
        logo.setImageResource(getResources().getIdentifier("safba_splash_logo", "drawable", getPackageName()));
        logo.setScaleType(ImageView.ScaleType.FIT_CENTER);
        int size = Math.round(148 * getResources().getDisplayMetrics().density);
        LinearLayout.LayoutParams logoParams = new LinearLayout.LayoutParams(size, size);
        content.addView(logo, logoParams);

        TextView title = new TextView(this);
        title.setText("سامانه فروش برق ایران");
        title.setTextColor(Color.WHITE);
        title.setTextSize(20);
        title.setGravity(Gravity.CENTER);
        title.setTypeface(null, android.graphics.Typeface.BOLD);
        LinearLayout.LayoutParams titleParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
        );
        titleParams.topMargin = Math.round(18 * getResources().getDisplayMetrics().density);
        content.addView(title, titleParams);

        TextView subtitle = new TextView(this);
        subtitle.setText("خرید و فروش هوشمند انرژی برق");
        subtitle.setTextColor(SAFBA_GOLD);
        subtitle.setTextSize(14);
        subtitle.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams subtitleParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
        );
        subtitleParams.topMargin = Math.round(8 * getResources().getDisplayMetrics().density);
        content.addView(subtitle, subtitleParams);

        splash.addView(content, contentParams);
        return splash;
    }

    private void hideSplashWhenReady() {
        if (splashView == null || splashView.getVisibility() != View.VISIBLE) return;
        long elapsed = System.currentTimeMillis() - splashStartedAt;
        long delay = Math.max(0L, MIN_SPLASH_DURATION_MS - elapsed);
        handler.postDelayed(() -> {
            if (splashView == null || splashView.getVisibility() != View.VISIBLE) return;
            splashView.animate()
                    .alpha(0f)
                    .setDuration(220L)
                    .withEndAction(() -> {
                        splashView.setVisibility(View.GONE);
                        ViewGroup parent = (ViewGroup) splashView.getParent();
                        if (parent != null) parent.removeView(splashView);
                    })
                    .start();
        }, delay);
    }

    @Override
    public void onBackPressed() {
        if (webView != null) {
            webView.evaluateJavascript(
                    "(function(){"
                            + "if(typeof window.closeSafbaChat==='function') return window.closeSafbaChat();"
                            + "var panel=document.getElementById('safbaChatPanel');"
                            + "if(!panel||!panel.classList.contains('open')) return false;"
                            + "var closeButton=document.getElementById('safbaChatClose');"
                            + "if(closeButton) closeButton.click(); else panel.classList.remove('open');"
                            + "return true;"
                            + "})()",
                    result -> {
                        if ("true".equals(result)) return;
                        continueBackNavigation();
                    }
            );
            return;
        }
        super.onBackPressed();
    }

    private void continueBackNavigation() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
            return;
        }
        super.onBackPressed();
    }
}
