import React, { useEffect } from 'react';
import { CartItem } from '../types/eyewear';

export interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  onClose: () => void;
  onUpdateQty: (itemId: string, delta: number) => void;
  onRemoveItem: (itemId: string) => void;
  onClearCart: () => void;
  onCheckout: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  items,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onCheckout,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  return (
    <div
      className="trikomi-cart-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Bag"
      onClick={onClose}
    >
      <aside
        className="trikomi-glass-panel trikomi-cart-drawer"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="trikomi-cart-drawer__header">
          <div>
            <h2 className="trikomi-cart-drawer__title">Your Studio Bag</h2>
            <p className="trikomi-cart-drawer__sub">
              {items.length === 0
                ? 'No frames saved in bag yet'
                : `${items.reduce((acc, i) => acc + i.quantity, 0)} configured item(s) • Saved locally`}
            </p>
          </div>
          <button
            type="button"
            className="trikomi-builder-btn"
            aria-label="Close bag"
            onClick={onClose}
          >
            ✕
          </button>
        </div>

        <div className="trikomi-cart-drawer__list">
          {items.length === 0 ? (
            <div className="trikomi-empty-state">
              <p>Configure any frame in Studio or Builder and click Add to Cart to save it here.</p>
            </div>
          ) : (
            items.map((item) => (
              <div key={item.id} className="trikomi-cart-item">
                <div className="trikomi-cart-item__info">
                  <div className="trikomi-cart-item__top">
                    <strong>{item.name}</strong>
                    <span>${item.price * item.quantity}</span>
                  </div>
                  <div className="trikomi-cart-item__meta">
                    {item.comboName} • {item.finish}
                    {item.antiReflective ? ' • AR' : ''}
                    {item.blueLightFilter ? ' • Blue-Light' : ''}
                  </div>
                  <div className="trikomi-cart-item__meta">
                    Fit: {item.fit.width} / {item.fit.bridge} / {item.fit.temple} mm
                  </div>
                </div>
                <div className="trikomi-cart-item__actions">
                  <div className="trikomi-qty-stepper">
                    <button
                      type="button"
                      aria-label={`Decrease quantity of ${item.name}`}
                      onClick={() => onUpdateQty(item.id, -1)}
                    >
                      −
                    </button>
                    <span>{item.quantity}</span>
                    <button
                      type="button"
                      aria-label={`Increase quantity of ${item.name}`}
                      onClick={() => onUpdateQty(item.id, 1)}
                    >
                      +
                    </button>
                  </div>
                  <button
                    type="button"
                    className="trikomi-cart-item__remove"
                    onClick={() => onRemoveItem(item.id)}
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {items.length > 0 && (
          <div className="trikomi-cart-drawer__footer">
            <div className="trikomi-cart-drawer__subtotal">
              <span>Subtotal</span>
              <strong>${subtotal.toLocaleString()}</strong>
            </div>
            <div className="trikomi-cart-drawer__cta-row">
              <button type="button" className="trikomi-builder-btn" onClick={onClearCart}>
                Clear Bag
              </button>
              <button type="button" className="trikomi-cta-primary" onClick={onCheckout}>
                Reserve Configuration
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
};
