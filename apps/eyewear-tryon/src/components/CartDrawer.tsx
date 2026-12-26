import { For, Show } from '@trikomi/core/ui';
import { eyewearTryOnStore } from '../store';

export const CartDrawer = () => {
  const getSubtotal = () =>
    eyewearTryOnStore.cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0);

  return (
    <Show when={() => eyewearTryOnStore.cartOpen}>
      <div
        class="trikomi-cart-backdrop"
        role="dialog"
        aria-modal="true"
        aria-label="Shopping Bag"
        onClick={() => eyewearTryOnStore.setCartOpen(false)}
      >
        <aside class="trikomi-glass-panel trikomi-cart-drawer" onClick={(e) => e.stopPropagation()}>
          <div class="trikomi-cart-drawer__header">
            <div>
              <h2 class="trikomi-cart-drawer__title">Your Studio Bag</h2>
              <p class="trikomi-cart-drawer__sub">
                {() =>
                  eyewearTryOnStore.cartItems.length === 0
                    ? 'No frames saved in bag yet'
                    : `${eyewearTryOnStore.cartItems.reduce((acc, i) => acc + i.quantity, 0)} configured item(s) • Saved locally`
                }
              </p>
            </div>
            <button
              type="button"
              class="trikomi-builder-btn"
              aria-label="Close bag"
              onClick={() => eyewearTryOnStore.setCartOpen(false)}
            >
              ✕
            </button>
          </div>

          <div class="trikomi-cart-drawer__list">
            <Show
              when={() => eyewearTryOnStore.cartItems.length > 0}
              fallback={() => (
                <div class="trikomi-empty-state">
                  <p>Configure any frame in Studio or Builder and click Add to Cart to save it here.</p>
                </div>
              )}
            >
              <For each={() => eyewearTryOnStore.cartItems} key={(item) => item.id}>
                {(item) => (
                  <div class="trikomi-cart-item">
                    <div class="trikomi-cart-item__info">
                      <div class="trikomi-cart-item__top">
                        <strong>{item.name}</strong>
                        <span>{() => `$${item.price * item.quantity}`}</span>
                      </div>
                      <div class="trikomi-cart-item__meta">
                        {`${item.comboName} • ${item.finish}${item.antiReflective ? ' • AR' : ''}${item.blueLightFilter ? ' • Blue-Light' : ''}`}
                      </div>
                      <div class="trikomi-cart-item__meta">
                        {`Fit: ${item.fit.width} / ${item.fit.bridge} / ${item.fit.temple} mm`}
                      </div>
                    </div>
                    <div class="trikomi-cart-item__actions">
                      <div class="trikomi-qty-stepper">
                        <button
                          type="button"
                          aria-label={`Decrease quantity of ${item.name}`}
                          onClick={() => eyewearTryOnStore.updateCartQty(item.id, -1)}
                        >
                          −
                        </button>
                        <span>{() => item.quantity}</span>
                        <button
                          type="button"
                          aria-label={`Increase quantity of ${item.name}`}
                          onClick={() => eyewearTryOnStore.updateCartQty(item.id, 1)}
                        >
                          +
                        </button>
                      </div>
                      <button
                        type="button"
                        class="trikomi-cart-item__remove"
                        onClick={() => eyewearTryOnStore.removeCartItem(item.id)}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                )}
              </For>
            </Show>
          </div>

          <Show when={() => eyewearTryOnStore.cartItems.length > 0}>
            <div class="trikomi-cart-drawer__footer">
              <div class="trikomi-cart-drawer__subtotal">
                <span>Subtotal</span>
                <strong>{() => `$${getSubtotal().toLocaleString()}`}</strong>
              </div>
              <div class="trikomi-cart-drawer__cta-row">
                <button type="button" class="trikomi-builder-btn" onClick={() => eyewearTryOnStore.clearCart()}>
                  Clear Bag
                </button>
                <button type="button" class="trikomi-cta-primary" onClick={() => eyewearTryOnStore.checkout()}>
                  Reserve Configuration
                </button>
              </div>
            </div>
          </Show>
        </aside>
      </div>
    </Show>
  );
};
