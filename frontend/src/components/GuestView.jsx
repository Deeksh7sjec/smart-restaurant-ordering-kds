import { useMemo, useState } from 'react';

export default function GuestView({
  session,
  tableNumber,
  setTableNumber,
  guestName,
  setGuestName,
  tables,
  deals,
  menuItems,
  cart,
  cartTotal,
  sessionOrders,
  sessionSubtotal,
  sessionTax,
  sessionGrandTotal,
  requestType,
  setRequestType,
  requestNotes,
  setRequestNotes,
  joinSession,
  closeSession,
  addToCart,
  updateCartQty,
  removeFromCart,
  clearCart,
  placeOrder,
  sendServiceRequest,
  getMenuName,
}) {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');

  const categories = useMemo(() => {
    const set = new Set(['ALL']);
    for (const item of menuItems) {
      if (item.category) set.add(item.category);
    }
    return Array.from(set);
  }, [menuItems]);

  const filteredMenu = useMemo(() => {
    const q = search.trim().toLowerCase();
    return menuItems.filter((item) => {
      const matchesCat = selectedCategory === 'ALL' || item.category === selectedCategory;
      const matchesQuery =
        !q ||
        String(item.name || '').toLowerCase().includes(q) ||
        String(item.category || '').toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [menuItems, search, selectedCategory]);

  return (
    <div className="guest-grid">
      <div>
        <section className="card">
          <h2>Table Session</h2>
          {session ? (
            <div className="row-between" style={{ flexWrap: 'wrap' }}>
              <div>
                Active Session: <strong>{session.id}</strong> | Table: <strong>{tableNumber}</strong>
                {guestName ? ' | Guest: ' + guestName : ''}
              </div>
              <button className="btn" onClick={() => closeSession(session.id)}>
                Leave / Close Session
              </button>
            </div>
          ) : (
            <form onSubmit={joinSession} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <select
                className="select"
                value={tableNumber}
                onChange={(e) => setTableNumber(e.target.value)}
              >
                {(tables.length ? tables.map((t) => t.table_number) : ['T-01', 'T-02', 'T-03', 'T-04']).map((num) => (
                  <option key={num} value={num}>{num}</option>
                ))}
              </select>
              <input
                className="input"
                type="text"
                placeholder="Guest name (optional)"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
              />
              <button type="submit" className="btn btn-active">Join Table</button>
            </form>
          )}
        </section>

        {deals.length > 0 && (
          <section className="card">
            <h2>Active Deals</h2>
            {deals.map((d) => (
              <div key={d.id || d.title} className="list-row">
                <div>
                  <strong>{d.title || d.name}</strong>
                  {d.description ? <span> - {d.description}</span> : null}
                </div>
              </div>
            ))}
          </section>
        )}

        <section className="card">
          <h2>Menu</h2>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
            <input
              className="input"
              type="text"
              placeholder="Search dishes..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ flex: '1 1 180px' }}
            />
            <select
              className="select"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>

          {filteredMenu.length === 0 ? (
            <p style={{ color: '#6b7280' }}>No matching menu items.</p>
          ) : (
            filteredMenu.map((item) => {
              const displayPrice = item.price ?? item.base_price ?? item.price_inr ?? item.unit_price ?? '';
              return (
                <div key={item.id} className="list-row">
                  <div>
                    <strong>{item.name}</strong>
                    {item.category ? <span className="badge" style={{ marginLeft: 8 }}>{item.category}</span> : null}
                    <div style={{ marginTop: 2 }}><small>Rs. {displayPrice}</small></div>
                  </div>
                  <button className="btn" onClick={() => addToCart(item)}>+ Add</button>
                </div>
              );
            })
          )}
        </section>
      </div>

      <div>
        <section className="card">
          <div className="row-between" style={{ marginBottom: 10 }}>
            <h2 style={{ margin: 0 }}>Current Order ({cart.length})</h2>
            {cart.length > 0 && (
              <button type="button" className="btn btn-sm" onClick={clearCart}>
                Clear
              </button>
            )}
          </div>
          {cart.length === 0 ? (
            <p style={{ color: '#6b7280', marginTop: 0 }}>No items in cart.</p>
          ) : (
            cart.map((c) => (
              <div key={c.menuItemId} className="row-between" style={{ marginBottom: 8 }}>
                <span>{c.name}</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => updateCartQty(c.menuItemId, c.quantity - 1)}
                  >
                    -
                  </button>
                  <strong>{c.quantity}</strong>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => updateCartQty(c.menuItemId, c.quantity + 1)}
                  >
                    +
                  </button>
                  <span style={{ minWidth: 64, textAlign: 'right' }}>
                    Rs. {Number(c.price || 0) * c.quantity}
                  </span>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => removeFromCart(c.menuItemId)}
                  >
                    x
                  </button>
                </div>
              </div>
            ))
          )}
          <div className="row-between" style={{ fontWeight: 700, borderTop: '1px solid #e5e7eb', paddingTop: 10, marginTop: 8 }}>
            <span>Cart Total</span>
            <span>Rs. {cartTotal}</span>
          </div>
          <button className="btn btn-active" style={{ width: '100%', marginTop: 12 }} onClick={placeOrder}>
            Place Order
          </button>
        </section>

        {session && (
          <section className="card">
            <h2>Your Orders ({sessionOrders.length})</h2>
            {sessionOrders.length === 0 ? (
              <p style={{ color: '#6b7280', marginTop: 0 }}>No orders placed in this session yet.</p>
            ) : (
              sessionOrders.map((o) => (
                <div key={o.id} style={{ borderBottom: '1px solid #e5e7eb', paddingBottom: 8, marginBottom: 8 }}>
                  <div className="row-between">
                    <strong>Order #{o.id}</strong>
                    <span className="badge">{o.status}</span>
                  </div>
                  {(o.items || []).map((item) => (
                    <div key={item.id} style={{ fontSize: 13, color: '#374151', marginTop: 4 }}>
                      {getMenuName(item.menu_item_id || item.menuItemId)} x {item.quantity} ({item.status || 'PENDING'})
                    </div>
                  ))}
                </div>
              ))
            )}
            <div style={{ borderTop: '1px solid #e5e7eb', paddingTop: 8, fontSize: 14 }}>
              <div className="row-between">
                <span>Subtotal</span>
                <span>Rs. {sessionSubtotal.toFixed(2)}</span>
              </div>
              <div className="row-between" style={{ color: '#4b5563', marginTop: 4 }}>
                <span>GST (5%)</span>
                <span>Rs. {sessionTax.toFixed(2)}</span>
              </div>
              <div className="row-between" style={{ fontWeight: 700, fontSize: 16, marginTop: 6 }}>
                <span>Grand Total</span>
                <span>Rs. {sessionGrandTotal.toFixed(2)}</span>
              </div>
            </div>
          </section>
        )}

        <section className="card">
          <h2>Service Request</h2>
          <form onSubmit={sendServiceRequest} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <select className="select" value={requestType} onChange={(e) => setRequestType(e.target.value)}>
              {['WATER', 'BILL', 'WAITER_CALL', 'CLEANING', 'OTHER'].map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
            <input
              className="input"
              type="text"
              placeholder="Notes (optional)"
              value={requestNotes}
              onChange={(e) => setRequestNotes(e.target.value)}
            />
            <button type="submit" className="btn btn-active">Send Request</button>
          </form>
        </section>
      </div>
    </div>
  );
}
