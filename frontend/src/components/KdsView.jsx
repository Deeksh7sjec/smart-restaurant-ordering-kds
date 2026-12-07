export default function KdsView({
  kdsOrders,
  showServedKds,
  setShowServedKds,
  getTableLabel,
  getMenuName,
  updateKdsItemStatus,
  markOrderItemsStatus,
}) {
  return (
    <section className="card">
      <div className="row-between" style={{ marginBottom: 14, flexWrap: 'wrap' }}>
        <h2 style={{ margin: 0 }}>Kitchen Display System (KDS)</h2>
        <button
          className={showServedKds ? 'btn btn-active' : 'btn'}
          onClick={() => setShowServedKds((v) => !v)}
        >
          {showServedKds ? 'Hide Served Orders' : 'Show All Orders'}
        </button>
      </div>

      {kdsOrders.length === 0 ? (
        <p style={{ color: '#6b7280' }}>No pending kitchen orders.</p>
      ) : (
        <div className="kds-grid">
          {kdsOrders.map((o) => {
            const guestLabel = o.placed_by_label || o.placedByLabel;
            return (
              <div key={o.id} className="kds-ticket">
                <div className="row-between" style={{ marginBottom: 8 }}>
                  <strong>{getTableLabel(o)} | Order #{o.id}</strong>
                  <span className="badge">{o.status}</span>
                </div>
                {guestLabel ? (
                  <div style={{ fontSize: 12, color: '#4b5563', marginBottom: 8 }}>Guest: {guestLabel}</div>
                ) : null}
                <div style={{ display: 'flex', gap: 6, marginBottom: 10, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => markOrderItemsStatus(o, 'READY')}
                  >
                    All Ready
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => markOrderItemsStatus(o, 'SERVED')}
                  >
                    All Served
                  </button>
                </div>
                {(o.items || []).map((item) => {
                  const menuId = item.menu_item_id || item.menuItemId;
                  const currentStatus = item.status || 'PENDING';
                  return (
                    <div key={item.id} style={{ padding: '8px 0', borderTop: '1px solid #e5e7eb' }}>
                      <div className="row-between" style={{ marginBottom: 6 }}>
                        <strong>{getMenuName(menuId)} x {item.quantity}</strong>
                        <span className="badge">{currentStatus}</span>
                      </div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {['PREPARING', 'READY', 'SERVED'].map((st) => (
                          <button
                            key={st}
                            className={currentStatus === st ? 'btn btn-sm btn-active' : 'btn btn-sm'}
                            onClick={() => updateKdsItemStatus(item.id, st)}
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
