package com.omideno7.newhope7.qa.offline;

import android.graphics.Rect;
import android.view.View;
import android.webkit.WebView;
import androidx.core.util.Consumer;
import androidx.core.content.ContextCompat;
import androidx.window.java.layout.WindowInfoTrackerCallbackAdapter;
import androidx.window.layout.DisplayFeature;
import androidx.window.layout.FoldingFeature;
import androidx.window.layout.WindowInfoTracker;
import androidx.window.layout.WindowLayoutInfo;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Read-only, window-local geometry. No device ID, user data, permissions or network. */
@CapacitorPlugin(name = "NH7FoldLayout")
public final class NH7FoldLayoutPlugin extends Plugin {
    private WindowInfoTrackerCallbackAdapter tracker;
    private Consumer<WindowLayoutInfo> listener;
    private WebView web;
    private WindowLayoutInfo info;
    private boolean running;
    private long revision;
    private JSObject snapshot = new JSObject();
    private String signature = "";
    private final View.OnLayoutChangeListener viewListener = (v,l,t,r,b,ol,ot,or,ob) -> refresh();

    @Override public void handleOnStart() { super.handleOnStart(); getActivity().runOnUiThread(this::start); }
    @Override public void handleOnStop() { getActivity().runOnUiThread(this::stop); super.handleOnStop(); }
    @Override public void handleOnDestroy() { getActivity().runOnUiThread(this::stop); super.handleOnDestroy(); }

    private void start() {
        if (running) return;
        running = true;
        web = getBridge().getWebView();
        web.addOnLayoutChangeListener(viewListener);
        try {
            tracker = new WindowInfoTrackerCallbackAdapter(WindowInfoTracker.Companion.getOrCreate(getActivity()));
            // Capture the registration identity so late callbacks from a stopped session are ignored.
            listener = new Consumer<WindowLayoutInfo>() {
                @Override public void accept(WindowLayoutInfo value) {
                    if (running && listener == this) { info = value; refresh(); }
                }
            };
            tracker.addWindowLayoutInfoListener(getActivity(), ContextCompat.getMainExecutor(getActivity()), listener);
        } catch (RuntimeException | LinkageError unavailable) {
            if (tracker != null && listener != null) tracker.removeWindowLayoutInfoListener(listener);
            tracker = null; listener = null; info = null;
        }
        refresh();
    }

    private void stop() {
        if (!running) return;
        running = false;
        if (tracker != null && listener != null) tracker.removeWindowLayoutInfoListener(listener);
        if (web != null) web.removeOnLayoutChangeListener(viewListener);
        listener = null; tracker = null; info = null;
        refresh(); // Clear the last fold geometry rather than retain it across activity stops.
        web = null;
    }

    private static JSObject rect(int x,int y,int w,int h) {
        return new JSObject().put("x",x).put("y",y).put("width",w).put("height",h);
    }

    private void refresh() {
        final int w = web == null ? 0 : web.getWidth();
        final int h = web == null ? 0 : web.getHeight();
        JSArray segments = new JSArray();
        FoldingFeature fold = null;
        if (running && info != null && w > 0 && h > 0) {
            for (DisplayFeature feature : info.getDisplayFeatures()) {
                if (!(feature instanceof FoldingFeature) || !((FoldingFeature) feature).isSeparating()) continue;
                if (fold != null) { fold = null; break; } // Never guess among multiple separating folds.
                fold = (FoldingFeature) feature;
            }
        }
        if (fold != null) {
            int[] origin = new int[2];
            web.getLocationInWindow(origin);
            Rect bounds = new Rect(fold.getBounds());
            bounds.offset(-origin[0], -origin[1]);
            // Only a fold spanning the complete WebView cross axis and strictly inside the other axis.
            if (fold.getOrientation() == FoldingFeature.Orientation.HORIZONTAL && bounds.left <= 0 && bounds.right >= w && bounds.top > 0 && bounds.bottom >= bounds.top && bounds.bottom < h) {
                segments.put(rect(0,0,w,bounds.top));
                segments.put(rect(0,bounds.bottom,w,h-bounds.bottom));
            } else if (fold.getOrientation() == FoldingFeature.Orientation.VERTICAL && bounds.top <= 0 && bounds.bottom >= h && bounds.left > 0 && bounds.right >= bounds.left && bounds.right < w) {
                segments.put(rect(0,0,bounds.left,h));
                segments.put(rect(bounds.right,0,w-bounds.right,h));
            }
        }
        final boolean known = running && info != null;
        final String next = known+":"+w+":"+h+":"+segments;
        if (next.equals(signature)) return;
        signature = next;
        snapshot = new JSObject().put("revision",++revision).put("known",known).put("width",w).put("height",h).put("segments",segments);
        notifyListeners("layoutChanged",snapshot,false);
    }

    @PluginMethod public void getLayout(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            refresh();
            call.resolve(snapshot);
        });
    }
}
