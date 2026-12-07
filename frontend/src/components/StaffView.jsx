export default function StaffView({
  tables,
  orders,
  sessionBills,
  serviceRequests,
  paidSessions,
  togglePaid,
  approveOrder,
  closeSession,
  acknowledgeRequest,
  getTableLabel,
  getMenuName,
  getOrderTotal,
  copyTableLink,
}) {
  const pendingOrdersCount = orders.filter((o) => o.status !== 'APPROVED' && o.status !== 'CLOSED').length;
  const openRequestsCount = serviceRequests.filter((sr) => sr.status !== 'ACKNOWLEDGED').length;

  return (
    <div>
      <section className="card">
        <div className="row-between" style={{ marginBottom: 12 }}>
          <h2 style={{ margin: 0 }}>Tables</h2>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <span className="badge">Pending Orders: {pendingOrdersCount}</span>
            <span className="badge">Open Requests: {openRequestsCount}</span>
          </div>
        </div>
        <div className="tables-grid">
          {tables.map((t) => (
            <div key={t.id} className="table-tile">
              <div className="row-between">
                <strong>{t.table_number}</strong>
                <span className="badge">{t.status}</span>
              </div>
              <div style={{ margin: '6px 0' }}>
                <small>{t.zone_name} - Cap {t.capacity}</small>
              </div>
              <button className="btn btn-sm" onClick={() => copyTableLink(t.table_number)}>
                Copy QR Link
              </button>
            </div>
          ))}
        </div>
      </section>

      <section className="card">
        <h2>Incoming & Active Orders</h2>
        {orders.length === 0 ? (
          <p style={{ color: '#6b7280' }}>No orders yet.</p>
        ) : (
          orders.map((o) => {
            const guestLabel = o.placed_by_label || o.placedByLabel;
            return (
              <div key={o.id} className="list-row" style={{ flexWrap: 'wrap' }}>
                <div>
                  <strong>{getTableLabel(o)}</strong> | <strong>Order #{o.id}</strong> — <span className="badge">{o.status}</span>
                  {guestLabel ? <small style={{ marginLeft: 8, color: '#4b5563' }}>({guestLabel})</small> : null}
                  <div style={{ fontSize: 13, color: '#374151', marginTop: 4 }}>
                    {(o.items || [])
                      .map((item) => getMenuName(item.menu_item_id || item.menuItemId) + ' x ' + item.quantity)
                      .join(', ') || 'No items listed'}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <strong>Rs. {getOrderTotal(o)}</strong>
                  {o.status !== 'APPROVED' && (
                    <button className="btn btn-active" onClick={() => approveOrder(o.id)}>Approve</button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </section>

      <section className="card">
        <h2>Session Billing & Settlement</h2>
        {sessionBills.length === 0 ? (
          <p style={{ color: '#6b7280' }}>No active session bills.</p>
        ) : (
          sessionBills.map((sb) => {
            const isPaid = Boolean(paidSessions[sb.sessionId]);
            return (
              <div key={sb.sessionId} className="table-tile row-between" style={{ marginBottom: 8, flexWrap: 'wrap' }}>
                <div>
                  <strong>{sb.tableLabel}</strong> — Session <strong>{sb.sessionId}</strong> ({sb.guestLabel})
                  <div style={{ fontSize: 13, color: '#374151', marginTop: 4 }}>
                    Orders: {sb.orders.length} | Subtotal: <strong>Rs. {sb.subtotal.toFixed(2)}</strong> | GST (5%):{' '}
                    <strong>Rs. {sb.tax.toFixed(2)}</strong> | Total: <strong>Rs. {sb.grandTotal.toFixed(2)}</strong>
                  </div>
                  <div style={{ fontSize: 13, marginTop: 4 }}>
                    Payment:{' '}
                    <strong style={{ color: isPaid ? '#15803d' : '#b45309' }}>
                      {isPaid ? 'PAID' : 'UNPAID'}
                    </strong>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button className={isPaid ? 'btn btn-active' : 'btn'} onClick={() => togglePaid(sb.sessionId)}>
                    {isPaid ? 'Paid' : 'Mark Paid'}
                  </button>
                  <button
                    className="btn"
                    style={{ opacity: isPaid ? 1 : 0.6 }}
                    onClick={() => closeSession(sb.sessionId)}
                  >
                    Close Session
                  </button>
                </div>
              </div>
            );
          })
        )}
      </section>

      <section className="card">
        <h2>Service Requests</h2>
        {serviceRequests.length === 0 ? (
          <p style={{ color: '#6b7280' }}>No service requests.</p>
        ) : (
          serviceRequests.map((sr) => (
            <div key={sr.id} className="list-row">
              <div>
                <strong>{getTableLabel(sr)}</strong> | <strong>#{sr.id} {sr.request_type || sr.requestType}</strong> ({sr.status})
                {sr.notes ? <div><small>{sr.notes}</small></div> : null}
              </div>
              {sr.status !== 'ACKNOWLEDGED' && (
                <button className="btn btn-active" onClick={() => acknowledgeRequest(sr.id)}>Acknowledge</button>
              )}
            </div>
          ))
        )}
      </section>
    </div>
  );
}
