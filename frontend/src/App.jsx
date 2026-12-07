import { useEffect, useState } from 'react';
import { apiRequest } from './api/client';
import { socket } from './socket';
import GuestView from './components/GuestView';
import StaffView from './components/StaffView';
import KdsView from './components/KdsView';
import './index.css';

const STORAGE_KEY = 'sre_guest_state_v1';
const GST_RATE = 0.05;

function readSavedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function getQueryTable() {
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get('table') || '';
  } catch {
    return '';
  }
}

export default function App() {
  const saved = readSavedState();
  const queryTable = getQueryTable();

  const [view, setView] = useState('guest');
  const [connected, setConnected] = useState(socket.connected);
  const [tables, setTables] = useState([]);
  const [menuItems, setMenuItems] = useState([]);
  const [deals, setDeals] = useState([]);
  const [orders, setOrders] = useState([]);
  const [serviceRequests, setServiceRequests] = useState([]);

  const [tableNumber, setTableNumber] = useState(queryTable || saved.tableNumber || 'T-01');
  const [guestName, setGuestName] = useState(saved.guestName || '');
  const [session, setSession] = useState(saved.session || null);
  const [cart, setCart] = useState(Array.isArray(saved.cart) ? saved.cart : []);
  const [requestType, setRequestType] = useState('WATER');
  const [requestNotes, setRequestNotes] = useState('');
  const [paidSessions, setPaidSessions] = useState({});
  const [showServedKds, setShowServedKds] = useState(false);
  const [banner, setBanner] = useState('');

  const showBanner = (msg) => {
    setBanner(msg);
    setTimeout(() => setBanner(''), 4000);
  };

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ session, tableNumber, guestName, cart })
      );
    } catch {
      // ignore storage quota errors
    }
  }, [session, tableNumber, guestName, cart]);

  const loadAll = async () => {
    try {
      const [tRes, mRes, dRes, oRes, srRes] = await Promise.allSettled([
        apiRequest('/tables'),
        apiRequest('/menu'),
        apiRequest('/deals'),
        apiRequest('/orders'),
        apiRequest('/service-requests'),
      ]);
      if (tRes.status === 'fulfilled') setTables(tRes.value.tables || []);
      if (mRes.status === 'fulfilled') setMenuItems(mRes.value.items || []);
      if (dRes.status === 'fulfilled') setDeals(dRes.value.deals || []);
      if (oRes.status === 'fulfilled') setOrders(oRes.value.orders || []);
      if (srRes.status === 'fulfilled') {
        setServiceRequests(srRes.value.serviceRequests || srRes.value.requests || []);
      }
    } catch (err) {
      showBanner(err.message);
    }
  };

  const emitRoleRooms = () => {
    if (session?.id) {
      socket.emit('join:table', { sessionId: session.id });
    }
    if (view === 'staff') {
      socket.emit('join:floor');
    } else if (view === 'kds') {
      socket.emit('join:kds');
    }
  };

  useEffect(() => {
    loadAll();

    const onConnect = () => {
      setConnected(true);
      emitRoleRooms();
    };
    const onDisconnect = () => setConnected(false);
    const onRealtimeUpdate = () => loadAll();

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('order:created', onRealtimeUpdate);
    socket.on('order:approved', onRealtimeUpdate);
    socket.on('kds:item_updated', onRealtimeUpdate);
    socket.on('service_request:created', onRealtimeUpdate);
    socket.on('service_request:acknowledged', onRealtimeUpdate);
    socket.on('table:session_closed', onRealtimeUpdate);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('order:created', onRealtimeUpdate);
      socket.off('order:approved', onRealtimeUpdate);
      socket.off('kds:item_updated', onRealtimeUpdate);
      socket.off('service_request:created', onRealtimeUpdate);
      socket.off('service_request:acknowledged', onRealtimeUpdate);
      socket.off('table:session_closed', onRealtimeUpdate);
    };
  }, [session?.id, view]);

  useEffect(() => {
    if (socket.connected) {
      emitRoleRooms();
    }
  }, [view, session?.id]);

  const joinSession = async (e) => {
    e.preventDefault();
    try {
      const res = await apiRequest('/sessions/join', {
        method: 'POST',
        body: JSON.stringify({
          tableNumber,
          guestName: guestName.trim() || 'Guest',
        }),
      });
      const activeSession = res.session;
      setSession(activeSession);
      if (activeSession?.id) {
        socket.emit('join:table', { sessionId: activeSession.id });
      }
      showBanner('Joined ' + tableNumber + ' (Session ' + (activeSession?.id || '') + ')');
      loadAll();
    } catch (err) {
      showBanner(err.message);
    }
  };

  const addToCart = (item) => {
    const unitPrice = item.price ?? item.base_price ?? item.price_inr ?? item.unit_price ?? 0;
    setCart((prev) => {
      const existing = prev.find((c) => c.menuItemId === item.id);
      if (existing) {
        return prev.map((c) =>
          c.menuItemId === item.id ? { ...c, quantity: c.quantity + 1 } : c
        );
      }
      return [...prev, { menuItemId: item.id, name: item.name, price: unitPrice, quantity: 1 }];
    });
  };

  const updateCartQty = (menuItemId, nextQty) => {
    if (nextQty <= 0) {
      removeFromCart(menuItemId);
      return;
    }
    setCart((prev) =>
      prev.map((c) => (c.menuItemId === menuItemId ? { ...c, quantity: nextQty } : c))
    );
  };

  const removeFromCart = (menuItemId) => {
    setCart((prev) => prev.filter((c) => c.menuItemId !== menuItemId));
  };

  const clearCart = () => setCart([]);

  const placeOrder = async () => {
    if (!session?.id) return showBanner('Join a table session first.');
    if (cart.length === 0) return showBanner('Add at least one item to the order.');
    try {
      await apiRequest('/orders', {
        method: 'POST',
        body: JSON.stringify({
          sessionId: session.id,
          placedByLabel: guestName.trim() || 'Guest',
          items: cart.map(({ menuItemId, quantity }) => ({ menuItemId, quantity })),
        }),
      });
      setCart([]);
      showBanner('Order placed!');
      loadAll();
    } catch (err) {
      showBanner(err.message);
    }
  };

  const sendServiceRequest = async (e) => {
    e.preventDefault();
    if (!session?.id) return showBanner('Join a table session first.');
    try {
      await apiRequest('/service-requests', {
        method: 'POST',
        body: JSON.stringify({
          sessionId: session.id,
          requestType,
          notes: requestNotes.trim() || undefined,
        }),
      });
      setRequestNotes('');
      showBanner('Sent ' + requestType + ' request');
      loadAll();
    } catch (err) {
      showBanner(err.message);
    }
  };

  const approveOrder = async (orderId) => {
    try {
      await apiRequest('/orders/' + orderId + '/approve', { method: 'PATCH' });
      showBanner('Order #' + orderId + ' approved');
      loadAll();
    } catch (err) {
      showBanner(err.message);
    }
  };

  const updateKdsItemStatus = async (orderItemId, status) => {
    try {
      await apiRequest('/kds/items/' + orderItemId + '/status', {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      showBanner('Item #' + orderItemId + ' -> ' + status);
      loadAll();
    } catch (err) {
      showBanner(err.message);
    }
  };

  const markOrderItemsStatus = async (order, status) => {
    const targets = (order.items || []).filter((item) => (item.status || 'PENDING') !== status);
    if (targets.length === 0) return;
    try {
      await Promise.all(
        targets.map((item) =>
          apiRequest('/kds/items/' + item.id + '/status', {
            method: 'PATCH',
            body: JSON.stringify({ status }),
          })
        )
      );
      showBanner('Order #' + order.id + ' -> ' + status);
      loadAll();
    } catch (err) {
      showBanner(err.message);
    }
  };

  const acknowledgeRequest = async (requestId) => {
    try {
      await apiRequest('/service-requests/' + requestId + '/acknowledge', { method: 'PATCH' });
      showBanner('Request #' + requestId + ' acknowledged');
      loadAll();
    } catch (err) {
      showBanner(err.message);
    }
  };

  const closeSession = async (sessionId) => {
    try {
      await apiRequest('/sessions/' + sessionId + '/close', { method: 'PATCH' });
      if (session?.id === sessionId) {
        setSession(null);
        setCart([]);
      }
      setPaidSessions((prev) => {
        const next = { ...prev };
        delete next[sessionId];
        return next;
      });
      showBanner('Session ' + sessionId + ' closed');
      loadAll();
    } catch (err) {
      showBanner(err.message);
    }
  };

  const togglePaid = (sessionId) => {
    setPaidSessions((prev) => ({ ...prev, [sessionId]: !prev[sessionId] }));
  };

  const copyTableLink = async (tbl) => {
    const url = window.location.origin + '/?table=' + encodeURIComponent(tbl);
    try {
      await navigator.clipboard.writeText(url);
      showBanner('Copied QR link: ' + url);
    } catch {
      showBanner('Table link: ' + url);
    }
  };

  const getMenuName = (menuItemId) => {
    const found = menuItems.find((m) => m.id === menuItemId);
    return found ? found.name : 'Menu #' + menuItemId;
  };

  const getMenuPrice = (menuItemId) => {
    const found = menuItems.find((m) => m.id === menuItemId);
    return Number(found?.price ?? found?.base_price ?? found?.price_inr ?? found?.unit_price ?? 0);
  };

  const getOrderTotal = (order) => {
    const itemsTotal = (order.items || []).reduce((sum, item) => {
      const unit = Number(
        item.unit_price ?? item.price ?? getMenuPrice(item.menu_item_id || item.menuItemId)
      );
      return sum + unit * item.quantity;
    }, 0);
    return Number(order.total_amount ?? order.totalAmount ?? itemsTotal);
  };

  const getTableLabel = (record) => {
    if (!record) return 'Unknown Table';
    if (record.table_number || record.tableNumber) {
      return record.table_number || record.tableNumber;
    }
    const sid = record.session_id || record.sessionId;
    if (sid && session?.id === sid) return tableNumber;
    const tid = record.table_id || record.tableId;
    if (tid) {
      const byId = tables.find((t) => t.id === tid);
      if (byId) return byId.table_number;
    }
    if (sid) {
      const bySession = tables.find(
        (t) => t.active_session_id === sid || t.session_id === sid || t.current_session_id === sid
      );
      if (bySession) return bySession.table_number;
      return 'Session #' + sid;
    }
    return 'Table N/A';
  };

  const cartTotal = cart.reduce((sum, c) => sum + Number(c.price || 0) * c.quantity, 0);

  const sessionOrders = session?.id
    ? orders.filter((o) => o.session_id === session.id || o.sessionId === session.id)
    : [];

  const sessionSubtotal = sessionOrders.reduce((sum, o) => sum + getOrderTotal(o), 0);
  const sessionTax = sessionSubtotal * GST_RATE;
  const sessionGrandTotal = sessionSubtotal + sessionTax;

  const activeSessionIds = new Set(
    tables
      .map((t) => t.active_session_id || t.session_id || t.current_session_id)
      .filter(Boolean)
  );
  if (session?.id) activeSessionIds.add(session.id);

  const groupedBySession = orders.reduce((acc, o) => {
    const sid = o.session_id || o.sessionId;
    if (!sid || o.status === 'CLOSED') return acc;
    if (activeSessionIds.size > 0 && !activeSessionIds.has(sid)) return acc;
    if (!acc[sid]) {
      acc[sid] = {
        sessionId: sid,
        tableLabel: getTableLabel(o),
        guestLabel: o.placed_by_label || o.placedByLabel || 'Guest',
        orders: [],
        subtotal: 0,
      };
    }
    acc[sid].orders.push(o);
    acc[sid].subtotal += getOrderTotal(o);
    return acc;
  }, {});

  const sessionBills = Object.values(groupedBySession).map((sb) => ({
    ...sb,
    tax: sb.subtotal * GST_RATE,
    grandTotal: sb.subtotal * (1 + GST_RATE),
  }));

  const kdsOrders = orders.filter((o) => {
    if (showServedKds) return true;
    const items = o.items || [];
    if (items.length === 0) return o.status !== 'CLOSED' && o.status !== 'SERVED';
    return items.some((i) => (i.status || 'PENDING') !== 'SERVED');
  });

  return (
    <div className="app-shell">
      <header className="app-header">
        <div>
          <h1 style={{ margin: 0, fontSize: 22 }}>Smart Restaurant Ecosystem</h1>
          <small style={{ color: '#6b7280' }}>
            Socket: {connected ? 'Connected (:4000)' : 'Disconnected'}
          </small>
        </div>
        <nav className="nav-group">
          <button className={view === 'guest' ? 'btn btn-active' : 'btn'} onClick={() => setView('guest')}>
            Guest
          </button>
          <button className={view === 'staff' ? 'btn btn-active' : 'btn'} onClick={() => setView('staff')}>
            Floor Staff
          </button>
          <button className={view === 'kds' ? 'btn btn-active' : 'btn'} onClick={() => setView('kds')}>
            KDS
          </button>
          <button className="btn" onClick={loadAll}>Refresh</button>
        </nav>
      </header>

      {banner && <div className="banner">{banner}</div>}

      {view === 'guest' && (
        <GuestView
          session={session}
          tableNumber={tableNumber}
          setTableNumber={setTableNumber}
          guestName={guestName}
          setGuestName={setGuestName}
          tables={tables}
          deals={deals}
          menuItems={menuItems}
          cart={cart}
          cartTotal={cartTotal}
          sessionOrders={sessionOrders}
          sessionSubtotal={sessionSubtotal}
          sessionTax={sessionTax}
          sessionGrandTotal={sessionGrandTotal}
          requestType={requestType}
          setRequestType={setRequestType}
          requestNotes={requestNotes}
          setRequestNotes={setRequestNotes}
          joinSession={joinSession}
          closeSession={closeSession}
          addToCart={addToCart}
          updateCartQty={updateCartQty}
          removeFromCart={removeFromCart}
          clearCart={clearCart}
          placeOrder={placeOrder}
          sendServiceRequest={sendServiceRequest}
          getMenuName={getMenuName}
        />
      )}

      {view === 'staff' && (
        <StaffView
          tables={tables}
          orders={orders}
          sessionBills={sessionBills}
          serviceRequests={serviceRequests}
          paidSessions={paidSessions}
          togglePaid={togglePaid}
          approveOrder={approveOrder}
          closeSession={closeSession}
          acknowledgeRequest={acknowledgeRequest}
          getTableLabel={getTableLabel}
          getMenuName={getMenuName}
          getOrderTotal={getOrderTotal}
          copyTableLink={copyTableLink}
        />
      )}

      {view === 'kds' && (
        <KdsView
          kdsOrders={kdsOrders}
          showServedKds={showServedKds}
          setShowServedKds={setShowServedKds}
          getTableLabel={getTableLabel}
          getMenuName={getMenuName}
          updateKdsItemStatus={updateKdsItemStatus}
          markOrderItemsStatus={markOrderItemsStatus}
        />
      )}
    </div>
  );
}
