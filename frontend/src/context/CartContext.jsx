import { createContext, useContext, useEffect, useMemo, useState } from 'react';

const CartContext = createContext(null);
const STORAGE_KEY = 'seka-cake-cart';

function readCart() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(readCart);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }, [items]);

  function addItem(product, requestedQuantity = 1) {
    if (Number(product.stock) < 1) return;
    setItems((current) => {
      const found = current.find((item) => item.id === product.id);
      if (found) {
        return current.map((item) => item.id === product.id
          ? {
            ...item,
            name: product.name,
            price: Number(product.price),
            imageUrl: product.imageUrl || null,
            stock: Number(product.stock),
            quantity: Math.min(item.quantity + requestedQuantity, Number(product.stock))
          }
          : item);
      }
      return [...current, {
        id: product.id,
        name: product.name,
        price: Number(product.price),
        imageUrl: product.imageUrl || null,
        quantity: Math.min(requestedQuantity, Number(product.stock)),
        stock: Number(product.stock)
      }];
    });
  }

  function setQuantity(id, quantity) {
    setItems((current) => current
      .map((item) => item.id === id ? { ...item, quantity: Math.max(0, Math.min(Number(quantity), item.stock)) } : item)
      .filter((item) => item.quantity > 0));
  }

  function clearCart() {
    setItems([]);
  }

  const value = useMemo(() => ({
    items,
    count: items.reduce((sum, item) => sum + item.quantity, 0),
    subtotal: items.reduce((sum, item) => sum + item.price * item.quantity, 0),
    addItem,
    setQuantity,
    clearCart
  }), [items]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart harus digunakan di dalam CartProvider.');
  return context;
}
