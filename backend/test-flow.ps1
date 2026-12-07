param([string]$Table = "T-01")
$base = "http://localhost:4000/api/v1"

$s1 = Invoke-RestMethod -Method Post -Uri "$base/sessions/join" -ContentType "application/json" -Body "{`"tableNumber`":`"$Table`"}"
$s2 = Invoke-RestMethod -Method Post -Uri "$base/sessions/join" -ContentType "application/json" -Body "{`"tableNumber`":`"$Table`"}"
$sid = $s2.session.id

$o2 = Invoke-RestMethod -Method Post -Uri "$base/orders" -ContentType "application/json" -Body (@{
  sessionId = $sid; placedByLabel = "Guest 2"
  items = @(@{ menuItemId = 5; quantity = 1; variantCode = "MEDIUM"; spiceLevel = 0; notes = "Less ice" })
} | ConvertTo-Json -Depth 4)

$oid2 = $o2.order.id
$app2 = Invoke-RestMethod -Method Patch -Uri "$base/orders/$oid2/approve"
$itemId = ($app2.order.items | Select-Object -First 1).id
Invoke-RestMethod -Method Patch -Uri "$base/kds/items/$itemId/status" -ContentType "application/json" -Body '{"status":"READY"}' | Out-Null
$closed = Invoke-RestMethod -Method Patch -Uri "$base/sessions/$sid/close"

[PSCustomObject]@{
  SessionId = $sid
  Guests    = $s2.session.guest_count
  Order2Id  = $oid2
  ItemReady = $itemId
  ClosedAs  = $closed.session.status
} | Format-Table -AutoSize
