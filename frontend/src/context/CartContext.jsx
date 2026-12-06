import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from './AuthContext';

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
  const { user } = useAuth();
  const [items, setItems] = useState(readCart);
  const [syncError, setSyncError] = useState('');

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }, [items]);

  useEffect(() => {
    let active = true;
    api('/products')
      .then((products) => {
        if (!active) return;
        const productsById = new Map(products.map((product) => [String(product.id), product]));
        setItems((current) => current.flatMap((item) => {
          const product = productsById.get(String(item.id));
          if (!product) return [];
          const stock = Number(product.stock);
          const quantity = Math.min(Number(item.quantity) || 0, stock);
          if (!Number.isFinite(stock) || stock < 1 || quantity < 1) return [];
          return [{
            ...item,
            id: product.id,
            name: product.name,
            price: Number(product.price),
            imageUrl: product.imageUrl || null,
            stock,
            quantity
          }];
        }));
        setSyncError('');
      })
      .catch((error) => {
        if (active) setSyncError(error.message);
      });
    return () => { active = false; };
  }, []);

  function addItem(product, requestedQuantity = 1) {
    if (user && user.role !== 'pelanggan') return;
    if (Number(product.stock) < 1) return;
    setItems((current) => {
      const found = current.find((item) => String(item.id) === String(product.id));
      if (found) {
        return current.map((item) => String(item.id) === String(product.id)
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
      .map((item) => String(item.id) === String(id) ? { ...item, quantity: Math.max(0, Math.min(Number(quantity), item.stock)) } : item)
      .filter((item) => item.quantity > 0));
  }

  function clearCart() {
    setItems([]);
  }

  const value = useMemo(() => ({
    items,
    count: items.reduce((sum, item) => sum + item.quantity, 0),
    subtotal: items.reduce((sum, item) => sum + item.price * item.quantity, 0),
    syncError,
    addItem,
    setQuantity,
    clearCart
  }), [items, syncError, user]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart harus digunakan di dalam CartProvider.');
  return context;
}
