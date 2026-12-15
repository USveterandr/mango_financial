package com.mangofinance.app;

import android.app.Activity;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;

import com.android.billingclient.api.AcknowledgePurchaseParams;
import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.PurchasesUpdatedListener;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryPurchasesParams;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONException;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

@CapacitorPlugin(name = "PlayBilling")
public class PlayBillingPlugin extends Plugin implements PurchasesUpdatedListener {

    private BillingClient billingClient;
    @Nullable
    private PluginCall pendingPurchaseCall;
    @Nullable
    private String pendingProductId;

    private synchronized void ensureConnected(Runnable onReady, PluginCall call) {
        if (billingClient != null && billingClient.isReady()) {
            onReady.run();
            return;
        }

        if (billingClient == null) {
            billingClient = BillingClient.newBuilder(getContext())
                .setListener(this)
                .enablePendingPurchases(
                    PendingPurchasesParams.newBuilder()
                        .enableOneTimeProducts()
                        .build()
                )
                .enableAutoServiceReconnection()
                .build();
        }

        billingClient.startConnection(new BillingClientStateListener() {
            private boolean handled = false;

            @Override
            public void onBillingSetupFinished(@NonNull BillingResult billingResult) {
                if (handled) return;
                handled = true;
                if (billingResult.getResponseCode() == BillingClient.BillingResponseCode.OK) {
                    onReady.run();
                } else {
                    clearPendingCall();
                    call.reject("Google Play Billing unavailable: " + billingResult.getDebugMessage());
                }
            }

            @Override
            public void onBillingServiceDisconnected() {
                // Next call will reconnect via ensureConnected.
            }
        });
    }

    private synchronized void clearPendingCall() {
        pendingPurchaseCall = null;
        pendingProductId = null;
    }

    @PluginMethod
    public void isAvailable(PluginCall call) {
        if (billingClient != null && billingClient.isReady()) {
            JSObject ret = new JSObject();
            ret.put("available", true);
            call.resolve(ret);
            return;
        }

        if (billingClient == null) {
            billingClient = BillingClient.newBuilder(getContext())
                .setListener(this)
                .enablePendingPurchases(
                    PendingPurchasesParams.newBuilder()
                        .enableOneTimeProducts()
                        .build()
                )
                .enableAutoServiceReconnection()
                .build();
        }

        billingClient.startConnection(new BillingClientStateListener() {
            private boolean handled = false;

            @Override
            public void onBillingSetupFinished(@NonNull BillingResult billingResult) {
                if (handled) return;
                handled = true;
                JSObject ret = new JSObject();
                boolean ok = billingResult.getResponseCode() == BillingClient.BillingResponseCode.OK;
                ret.put("available", ok);
                if (!ok) {
                    ret.put("reason", billingResult.getDebugMessage());
                }
                call.resolve(ret);
            }

            @Override
            public void onBillingServiceDisconnected() {}
        });
    }

    @PluginMethod
    public void querySubscriptions(PluginCall call) {
        JSArray ids = call.getArray("productIds");
        if (ids == null || ids.length() == 0) {
            call.reject("productIds is required.");
            return;
        }

        List<QueryProductDetailsParams.Product> productList = new ArrayList<>();
        for (int i = 0; i < ids.length(); i++) {
            try {
                String id = ids.getString(i);
                if (id != null && !id.isEmpty()) {
                    productList.add(
                        QueryProductDetailsParams.Product.newBuilder()
                            .setProductId(id)
                            .setProductType(BillingClient.ProductType.SUBS)
                            .build()
                    );
                }
            } catch (JSONException ignored) {}
        }

        if (productList.isEmpty()) {
            call.reject("No valid productIds provided.");
            return;
        }

        ensureConnected(() -> {
            QueryProductDetailsParams params = QueryProductDetailsParams.newBuilder()
                .setProductList(productList)
                .build();

            billingClient.queryProductDetailsAsync(params, (billingResult, queryResult) -> {
                if (billingResult.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                    call.reject("Failed to query subscriptions: " + billingResult.getDebugMessage());
                    return;
                }

                List<ProductDetails> productDetailsList = queryResult != null ? queryResult.getProductDetailsList() : null;
                JSArray products = new JSArray();
                if (productDetailsList != null) {
                    for (ProductDetails details : productDetailsList) {
                        JSObject item = new JSObject();
                        item.put("productId", details.getProductId());
                        item.put("title", details.getTitle());
                        item.put("description", details.getDescription());

                        ProductDetails.SubscriptionOfferDetails selectedOffer = selectPreferredOffer(details, null);
                        if (selectedOffer != null) {
                            item.put("offerToken", selectedOffer.getOfferToken());
                            List<ProductDetails.PricingPhase> phases = selectedOffer.getPricingPhases().getPricingPhaseList();
                            if (!phases.isEmpty()) {
                                // Show the recurring/last phase price if the first phase is a free trial.
                                ProductDetails.PricingPhase displayPhase = phases.get(phases.size() - 1);
                                item.put("formattedPrice", displayPhase.getFormattedPrice());
                                item.put("priceCurrencyCode", displayPhase.getPriceCurrencyCode());
                                item.put("priceAmountMicros", displayPhase.getPriceAmountMicros());
                            }
                        }
                        products.put(item);
                    }
                }

                JSObject ret = new JSObject();
                ret.put("products", products);
                call.resolve(ret);
            });
        }, call);
    }

    @PluginMethod
    public void purchaseSubscription(PluginCall call) {
        String productId = call.getString("productId");
        String basePlanId = call.getString("basePlanId");
        String userId = call.getString("userId");
        if (productId == null || productId.isEmpty()) {
            call.reject("productId is required.");
            return;
        }

        synchronized (this) {
            if (pendingPurchaseCall != null) {
                call.reject("Another purchase is already in progress.");
                return;
            }
            pendingPurchaseCall = call;
            pendingProductId = productId;
        }

        ensureConnected(() -> {
            QueryProductDetailsParams params = QueryProductDetailsParams.newBuilder()
                .setProductList(
                    Collections.singletonList(
                        QueryProductDetailsParams.Product.newBuilder()
                            .setProductId(productId)
                            .setProductType(BillingClient.ProductType.SUBS)
                            .build()
                    )
                )
                .build();

            billingClient.queryProductDetailsAsync(params, (billingResult, queryResult) -> {
                List<ProductDetails> productDetailsList = queryResult != null ? queryResult.getProductDetailsList() : null;
                if (billingResult.getResponseCode() != BillingClient.BillingResponseCode.OK
                        || productDetailsList == null
                        || productDetailsList.isEmpty()) {
                    clearPendingCall();
                    call.reject("Subscription product not found in Google Play: " + productId);
                    return;
                }

                ProductDetails details = productDetailsList.get(0);
                ProductDetails.SubscriptionOfferDetails offer = selectPreferredOffer(details, basePlanId);
                if (offer == null) {
                    clearPendingCall();
                    call.reject("No active offer found for " + productId + " base plan " + basePlanId);
                    return;
                }

                BillingFlowParams.ProductDetailsParams productDetailsParams =
                    BillingFlowParams.ProductDetailsParams.newBuilder()
                        .setProductDetails(details)
                        .setOfferToken(offer.getOfferToken())
                        .build();

                BillingFlowParams.Builder flowBuilder = BillingFlowParams.newBuilder()
                    .setProductDetailsParamsList(Collections.singletonList(productDetailsParams));

                if (userId != null && !userId.isEmpty()) {
                    flowBuilder.setObfuscatedAccountId(userId);
                }

                Activity activity = getActivity();
                if (activity == null) {
                    clearPendingCall();
                    call.reject("Android activity is not available.");
                    return;
                }

                activity.runOnUiThread(() -> {
                    BillingResult launchResult = billingClient.launchBillingFlow(activity, flowBuilder.build());
                    if (launchResult.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                        clearPendingCall();
                        call.reject("Could not open Google Play checkout: " + launchResult.getDebugMessage());
                    }
                });
            });
        }, call);
    }

    @PluginMethod
    public void restorePurchases(PluginCall call) {
        ensureConnected(() -> {
            QueryPurchasesParams params = QueryPurchasesParams.newBuilder()
                .setProductType(BillingClient.ProductType.SUBS)
                .build();

            billingClient.queryPurchasesAsync(params, (billingResult, purchasesList) -> {
                if (billingResult.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                    call.reject("Failed to query purchases: " + billingResult.getDebugMessage());
                    return;
                }

                JSArray purchases = new JSArray();
                for (Purchase purchase : purchasesList) {
                    if (purchase.getPurchaseState() == Purchase.PurchaseState.PURCHASED) {
                        purchases.put(purchaseToJSObject(purchase, null));
                    }
                }

                JSObject ret = new JSObject();
                ret.put("purchases", purchases);
                call.resolve(ret);
            });
        }, call);
    }

    @Override
    public void onPurchasesUpdated(@NonNull BillingResult billingResult, @Nullable List<Purchase> purchases) {
        PluginCall call;
        String targetProductId;
        synchronized (this) {
            call = pendingPurchaseCall;
            targetProductId = pendingProductId;
        }
        if (call == null) {
            return;
        }

        int responseCode = billingResult.getResponseCode();
        if (responseCode == BillingClient.BillingResponseCode.USER_CANCELED) {
            clearPendingCall();
            call.reject("Purchase canceled.", "USER_CANCELED");
            return;
        }

        if (responseCode != BillingClient.BillingResponseCode.OK || purchases == null || purchases.isEmpty()) {
            clearPendingCall();
            String msg = billingResult.getDebugMessage();
            call.reject(msg != null && !msg.isEmpty() ? msg : "Google Play purchase failed (code " + responseCode + ").");
            return;
        }

        Purchase matched = purchases.get(0);
        if (targetProductId != null) {
            for (Purchase p : purchases) {
                if (p.getProducts().contains(targetProductId)) {
                    matched = p;
                    break;
                }
            }
        }

        if (matched.getPurchaseState() == Purchase.PurchaseState.PENDING) {
            clearPendingCall();
            call.reject("Purchase is pending payment confirmation in Google Play.", "PENDING");
            return;
        }

        if (matched.getPurchaseState() != Purchase.PurchaseState.PURCHASED) {
            clearPendingCall();
            call.reject("Purchase was not completed.");
            return;
        }

        final Purchase finalPurchase = matched;
        final String resolvedProductId = targetProductId != null
            ? targetProductId
            : (finalPurchase.getProducts().isEmpty() ? "" : finalPurchase.getProducts().get(0));

        if (!finalPurchase.isAcknowledged()) {
            AcknowledgePurchaseParams ackParams = AcknowledgePurchaseParams.newBuilder()
                .setPurchaseToken(finalPurchase.getPurchaseToken())
                .build();
            billingClient.acknowledgePurchase(ackParams, ackResult -> {
                clearPendingCall();
                JSObject ret = purchaseToJSObject(finalPurchase, resolvedProductId);
                ret.put("acknowledged", ackResult.getResponseCode() == BillingClient.BillingResponseCode.OK);
                call.resolve(ret);
            });
        } else {
            clearPendingCall();
            call.resolve(purchaseToJSObject(finalPurchase, resolvedProductId));
        }
    }

    @Nullable
    private ProductDetails.SubscriptionOfferDetails selectPreferredOffer(ProductDetails details, @Nullable String basePlanId) {
        List<ProductDetails.SubscriptionOfferDetails> all = details.getSubscriptionOfferDetails();
        if (all == null || all.isEmpty()) return null;

        // Only offers on the requested base plan (monthly or annual). Play only
        // returns offers the user is eligible for, so a free-trial offer here
        // means this user may still take the trial.
        List<ProductDetails.SubscriptionOfferDetails> offers = new java.util.ArrayList<>();
        for (ProductDetails.SubscriptionOfferDetails offer : all) {
            if (basePlanId == null || basePlanId.isEmpty() || basePlanId.equals(offer.getBasePlanId())) {
                offers.add(offer);
            }
        }
        if (offers.isEmpty()) return null;

        // Prefer an offer with a free-trial phase if the user is eligible.
        for (ProductDetails.SubscriptionOfferDetails offer : offers) {
            for (ProductDetails.PricingPhase phase : offer.getPricingPhases().getPricingPhaseList()) {
                if (phase.getPriceAmountMicros() == 0) {
                    return offer;
                }
            }
        }
        return offers.get(0);
    }

    private JSObject purchaseToJSObject(Purchase purchase, @Nullable String preferredProductId) {
        JSObject obj = new JSObject();
        String productId = preferredProductId;
        if (productId == null || productId.isEmpty()) {
            List<String> products = purchase.getProducts();
            productId = products.isEmpty() ? "" : products.get(0);
        }
        obj.put("purchaseToken", purchase.getPurchaseToken());
        obj.put("productId", productId);
        obj.put("orderId", purchase.getOrderId() != null ? purchase.getOrderId() : "");
        obj.put("purchaseState", purchase.getPurchaseState());
        obj.put("acknowledged", purchase.isAcknowledged());
        obj.put("purchaseTime", purchase.getPurchaseTime());
        return obj;
    }
}
