# Choosing a quote after an RFQ, with the weightage of the parameters

The production store asks for TMT bars 12 mm. Purchase sends an RFQ to three vendors: Kaveri Steels and Malabar TMT Traders have supplied this month (Kaveri on time, Malabar late), so they have a vendor rating; Sahyadri Rebars is new. Their quotes differ in rate, freight, delivery days and credit. Compare and choose shows, for the one item, landed cost and its rank (which decides) and, for each parameter, the value, its score out of 100, its weight and the points it gives, added up to the secondary score. The first RFQ is left waiting for a person to choose on the screen. The second is given its own weights, awarded to a quote that is not the lowest landed cost with a reason, and becomes a purchase order.

## 1. Preparation

- Target: **test** — client test, config test_config, folder DigiTrans/test, dd 2.04, user consult.amplify.demo@gmail.com
- Run: 2026-11-29 03:46 to 2026-11-29 03:55 (India time)
- People who acted: the DigiTrans account, acct.rfq@scenario.test, buyer.rfq@scenario.test, accm.rfq@scenario.test, store.rfq@scenario.test, req.rfq@scenario.test
- Each person was signed in by the scenario runner (logged in the edit log as "Signed in by the scenario runner"); every save went through the same actions as the screens. Sign-ins are left out of the steps below.

## 2. Walkthrough

### 1. Read the settings — ✓

- **Who:** the DigiTrans account
- **Did:** `settings.list` with `{}`
- **Answer:** done (9662 ms)
- **Kept:** docsVer = `2`

### 2. Party documents not required for this test — ✓

Uploading files is not part of this scenario.

- **Who:** the DigiTrans account
- **Did:** `settings.save` with `{"key":"parties.require_documents","version":"$docsVer","value":"no"}`
- **Answer:** done (2567 ms)
- **Edit log:** cfg.settings setting (10e42177)
- **Expected:** {"okOrDuplicate":true} — met

### 3. Add Suresh Production (PROD_SUP) — ✓

- **Who:** the DigiTrans account
- **Did:** `users.save` with `{"name":"Suresh Production","login":"req.rfq@scenario.test","roles":["PROD_SUP"]}`
- **Answer:** done (10707 ms)
- **Edit log:** mdm.user insert (4f79b83d); mdm.user_role insert (aa17d17c)
- **Expected:** {"okOrDuplicate":true} — met

### 4. Add Priya Purchase (PURCHASE_EXEC) — ✓

- **Who:** the DigiTrans account
- **Did:** `users.save` with `{"name":"Priya Purchase","login":"buyer.rfq@scenario.test","roles":["PURCHASE_EXEC"]}`
- **Answer:** done (12539 ms)
- **Edit log:** mdm.user insert (2b3470e3); mdm.user_role insert (849452f4)
- **Expected:** {"okOrDuplicate":true} — met

### 5. Add Manoj Store (STOREKEEPER) — ✓

- **Who:** the DigiTrans account
- **Did:** `users.save` with `{"name":"Manoj Store","login":"store.rfq@scenario.test","roles":["STOREKEEPER"]}`
- **Answer:** done (11676 ms)
- **Edit log:** mdm.user insert (96b3cc2c); mdm.user_role insert (01fc8c2a)
- **Expected:** {"okOrDuplicate":true} — met

### 6. Add Thomas Accountant (ACCOUNTANT) — ✓

- **Who:** the DigiTrans account
- **Did:** `users.save` with `{"name":"Thomas Accountant","login":"acct.rfq@scenario.test","roles":["ACCOUNTANT"]}`
- **Answer:** done (10972 ms)
- **Edit log:** mdm.user insert (7cad0755); mdm.user_role insert (5f13f005)
- **Expected:** {"okOrDuplicate":true} — met

### 7. Add Sheela Accounts Manager (ACC_MGR) — ✓

- **Who:** the DigiTrans account
- **Did:** `users.save` with `{"name":"Sheela Accounts Manager","login":"accm.rfq@scenario.test","roles":["ACC_MGR"]}`
- **Answer:** done (11809 ms)
- **Edit log:** mdm.user insert (40c3f54e); mdm.user_role insert (0e8e0601)
- **Expected:** {"okOrDuplicate":true} — met

### 8. Look up the 18 % GST rate — ✓

- **Who:** the DigiTrans account
- **Did:** `items.get` with `{}`
- **Answer:** done (3535 ms)
- **Kept:** g18 = `e0d21a7c-05b0-4960-9174-aa4735196027`

### 9. Add the item TMT bar 12 mm — ✓

- **Who:** the DigiTrans account
- **Did:** `items.save` with `{"name":"TMT bar 12 mm (RFQ walk-through)","base_uom":"KGS","hsn_sac":"7214","rate":72,"tax_code_id":"$g18"}`
- **Answer:** done (10466 ms)
- **Kept:** itemId = `79359664-eba6-498a-8f93-5a0d126d1723`, itemVer = `1`
- **Edit log:** mdm.hsn_sac insert (12efc3f7); mdm.item insert (79359664); mdm.price_list_item insert (0ca6ac90); wf.notification insert (5cf2d8fa); wf.notification insert (d7fd118b); wf.notification insert (13676cb3); wf.notification insert (80a88ce8); wf.notification insert (7e1255e7)

### 10. Accounts checks the item's tax — ✓

- **Who:** acct.rfq@scenario.test
- **Did:** `items.verifyTax` with `{"id":"$itemId","version":"$itemVer"}`
- **Answer:** done (18540 ms)
- **Edit log:** mdm.item update (79359664); mdm.hsn_sac update (12efc3f7)

### 11. Look up the kinds of business and the payment terms — ✓

- **Who:** buyer.rfq@scenario.test
- **Did:** `parties.get` with `{}`
- **Answer:** done (15837 ms)
- **Kept:** biz = `fae50978-402b-49ca-aa47-ad2c2a192241`, t30 = `c02a1bb8-dff2-4af7-9bfb-c8d0fe36dd4c`, t45 = `b94f8986-288c-42bd-8d0e-7fb866e1ae36`, t60 = `225669b6-fdb3-489c-95e1-5f28346aed83`

### 12. Purchase adds the vendor Kaveri Steels — ✓

- **Who:** buyer.rfq@scenario.test
- **Did:** `parties.save` with `{"name":"Kaveri Steels","party_type":"company","business_category_id":"$biz","gstin":"32NXRCK9651S1ZS","pan":"NXRCK9651S","isCustomer":false,"isVendor":true,"address":{"country_code":"IN","address_line1":"Industrial Estate","city":"Kochi","state_code":"32","pin_code":"682019"},"points":[{"channel":" …`
- **Answer:** done (11080 ms)
- **Kept:** vA = `fae236d0-8ad7-4d27-9658-0901a134579b`, vAVer = `1`
- **Edit log:** mdm.party insert (fae236d0); mdm.party_address insert (9edd5fdd); mdm.party_contact_point insert (73dddf54); mdm.vendor insert (150f3494); wf.notification insert (0a65a598); wf.notification insert (cdbd90b9); wf.notification insert (16d30bfc); wf.notification insert (8841d578); wf.notification insert (a3017f0e); wf.notification insert (3309fef7); wf.notification insert (c59b1e74); wf.notification insert (fdb02365); and 1 more entries

### 13. Accounts verifies Kaveri Steels — ✓

- **Who:** accm.rfq@scenario.test
- **Did:** `parties.verify` with `{"id":"$vA","version":"$vAVer","checks":{"party":["details"]}}`
- **Answer:** done (17374 ms)
- **Edit log:** mdm.party update (fae236d0); mdm.party_verification insert (58b3c7a9)

### 14. Purchase adds the vendor Malabar TMT Traders — ✓

- **Who:** buyer.rfq@scenario.test
- **Did:** `parties.save` with `{"name":"Malabar TMT Traders","party_type":"company","business_category_id":"$biz","gstin":"32DTKCM9973U1Z2","pan":"DTKCM9973U","isCustomer":false,"isVendor":true,"address":{"country_code":"IN","address_line1":"Industrial Estate","city":"Kozhikode","state_code":"32","pin_code":"673001"},"points":[{" …`
- **Answer:** done (8622 ms)
- **Kept:** vB = `462378b8-7f03-4dd0-8017-7e6020e2fdca`, vBVer = `1`
- **Edit log:** mdm.party insert (462378b8); mdm.party_address insert (1aa6b764); mdm.party_contact_point insert (337fe252); mdm.vendor insert (186c1035); wf.notification insert (06a1c667); wf.notification insert (5d14372b); wf.notification insert (f4ebdf9c); wf.notification insert (0ba7525e); wf.notification insert (1d084680); wf.notification insert (7a560ddf); wf.notification insert (b1c7f5c4); wf.notification insert (09ee19ca); and 1 more entries

### 15. Accounts verifies Malabar TMT Traders — ✓

- **Who:** accm.rfq@scenario.test
- **Did:** `parties.verify` with `{"id":"$vB","version":"$vBVer","checks":{"party":["details"]}}`
- **Answer:** done (5830 ms)
- **Edit log:** mdm.party update (462378b8); mdm.party_verification insert (6e22ed9f)

### 16. Purchase adds the vendor Sahyadri Rebars — ✓

- **Who:** buyer.rfq@scenario.test
- **Did:** `parties.save` with `{"name":"Sahyadri Rebars","party_type":"company","business_category_id":"$biz","gstin":"32NOSCS6885T1ZT","pan":"NOSCS6885T","isCustomer":false,"isVendor":true,"address":{"country_code":"IN","address_line1":"Industrial Estate","city":"Thrissur","state_code":"32","pin_code":"680001"},"points":[{"chann …`
- **Answer:** done (9969 ms)
- **Kept:** vC = `54f76ab9-ab11-457e-8724-0aa6cca03e44`, vCVer = `1`
- **Edit log:** mdm.party insert (54f76ab9); mdm.party_address insert (c7c7a33f); mdm.party_contact_point insert (3cb9dc50); mdm.vendor insert (f0c727be); wf.notification insert (3ee6dac8); wf.notification insert (8ea94005); wf.notification insert (a83d71b8); wf.notification insert (32785887); wf.notification insert (561d80e8); wf.notification insert (e4685ad6); wf.notification insert (2b65faf1); wf.notification insert (87e39c7a); and 1 more entries

### 17. Accounts verifies Sahyadri Rebars — ✓

- **Who:** accm.rfq@scenario.test
- **Did:** `parties.verify` with `{"id":"$vC","version":"$vCVer","checks":{"party":["details"]}}`
- **Answer:** done (5906 ms)
- **Edit log:** mdm.party update (54f76ab9); mdm.party_verification insert (6c298d94)

### 18. History: Kaveri Steels is ordered 100 kg at ₹68, due today — ✓

- **Who:** buyer.rfq@scenario.test
- **Did:** `po.save` with `{"vendorPartyId":"$vA","expected_date":"2026-11-29","lines":[{"item_id":"$itemId","qty":100,"rate":68}]}`
- **Answer:** done (13035 ms)
- **Kept:** hpoA = `5832a41a-746a-4c10-8d61-d848e6b95ba6`, hplA = `876a6eb7-7373-4d86-af40-5ace16636626`
- **Edit log:** mdm.number_series update (5b3a5bad); purchase.purchase_order insert (5832a41a); purchase.po_line insert (876a6eb7)

### 19. Purchase sends it (below the first approval limit: approved at once) — ✓

- **Who:** buyer.rfq@scenario.test
- **Did:** `po.submit` with `{"id":"$hpoA"}`
- **Answer:** done (13147 ms)
- **Edit log:** purchase.purchase_order update (5832a41a); mdm.item update (79359664)

### 20. The store receives the 100 kg today — ✓

- **Who:** store.rfq@scenario.test
- **Did:** `grn.create` with `{"poId":"$hpoA","lines":[{"poLineId":"$hplA","qty":100}]}`
- **Answer:** done (34253 ms)
- **Edit log:** mdm.number_series update (80b333df); purchase.goods_receipt insert (db41cc68); purchase.grn_line insert (97388b22); purchase.po_line update (876a6eb7); purchase.stock_ledger insert (485029aa); purchase.stock_balance insert (9df57fc2); mdm.number_series update (b2659637); fin.journal_entry insert (32091d6d); fin.journal_line insert (6d3dc51e); fin.journal_line insert (5512637c); purchase.purchase_order update (5832a41a); purchase.goods_receipt update (db41cc68)

### 21. History: Malabar TMT Traders is ordered 100 kg at ₹67, due five days ago — ✓

- **Who:** buyer.rfq@scenario.test
- **Did:** `po.save` with `{"vendorPartyId":"$vB","expected_date":"2026-11-24","lines":[{"item_id":"$itemId","qty":100,"rate":67}]}`
- **Answer:** done (11608 ms)
- **Kept:** hpoB = `f48d5dca-5b7d-4981-bd12-fd4cb7fa1639`, hplB = `907e81c1-fe02-4949-8631-c3db4dadf2de`
- **Edit log:** mdm.number_series update (5b3a5bad); purchase.purchase_order insert (f48d5dca); purchase.po_line insert (907e81c1)

### 22. Purchase sends it (below the first approval limit: approved at once) — ✓

- **Who:** buyer.rfq@scenario.test
- **Did:** `po.submit` with `{"id":"$hpoB"}`
- **Answer:** done (11720 ms)
- **Edit log:** purchase.purchase_order update (f48d5dca); mdm.item update (79359664)

### 23. The store receives the 100 kg today — ✓

- **Who:** store.rfq@scenario.test
- **Did:** `grn.create` with `{"poId":"$hpoB","lines":[{"poLineId":"$hplB","qty":100}]}`
- **Answer:** done (16515 ms)
- **Edit log:** mdm.number_series update (80b333df); purchase.goods_receipt insert (c5db4956); purchase.grn_line insert (72ee588c); purchase.po_line update (907e81c1); purchase.stock_ledger insert (cb4d03fa); purchase.stock_balance update (9df57fc2); mdm.number_series update (b2659637); fin.journal_entry insert (84afedec); fin.journal_line insert (19485bfe); fin.journal_line insert (1f3929e7); purchase.purchase_order update (f48d5dca); purchase.goods_receipt update (c5db4956)

### 24. Work out this month's vendor ratings — ✓

Normally done on the 1st for the month before; run here so the ratings exist. Kaveri delivered on time, Malabar five days late; Sahyadri has no deliveries, so it is a new vendor.

- **Who:** the DigiTrans account
- **Did:** `scores.compute` with `{}`
- **Answer:** done (10526 ms)
- **Kept:** rA = `100`, rB = `55.56`
- **Edit log:** purchase.vendor_score insert (151c6fcf); purchase.vendor_score insert (56816e1a); mdm.vendor update (31340b00); mdm.vendor status (31340b00); purchase.vendor_review insert (a01fe462); wf.notification insert (1dc5f361); wf.notification insert (80f7126f); wf.notification insert (4e09ecda); purchase.vendor_score insert (bf72b6b8); purchase.vendor_score insert (796abff5); purchase.vendor_score insert (a5ea9186); mdm.vendor update (186c1035); and 6 more entries

### 25. Production asks for 1,000 kg of TMT bar — ✓

- **Who:** req.rfq@scenario.test
- **Did:** `requests.save` with `{"source":"production_store","lines":[{"item_id":"$itemId","qty":1000}],"submit":true,"confirmDuplicate":true}`
- **Answer:** done (19812 ms)
- **Kept:** req1 = `68f46c24-7c55-4714-a30a-31a0d69dd8a9`, rl1 = `662c660c-8e51-4bdd-9f3c-b89892731a54`, req1No = `PR/2026-27/0003`
- **Edit log:** mdm.number_series update (52a87fab); purchase.purchase_request insert (68f46c24); purchase.purchase_request_line insert (662c660c)

### 26. Purchase makes an RFQ to the three vendors — ✓

- **Who:** buyer.rfq@scenario.test
- **Did:** `rfq.save` with `{"requestId":"$req1","vendorPartyIds":["$vA","$vB","$vC"],"reply_by":"2026-12-04","terms":"Delivery to our store; rates before GST"}`
- **Answer:** done (8212 ms)
- **Kept:** rfq1 = `9d864449-d8d3-448d-9f70-511170418e72`, rfq1Ver = `1`, rfq1No = `RFQ/2026-27/0001`
- **Edit log:** mdm.number_series update (4e776232); purchase.rfq insert (9d864449)

### 27. Purchase sends the RFQ — ✓

- **Who:** buyer.rfq@scenario.test
- **Did:** `rfq.issue` with `{"id":"$rfq1","version":"$rfq1Ver"}`
- **Answer:** done (8247 ms)
- **Edit log:** purchase.rfq update (9d864449); purchase.rfq dispatch (9d864449)

### 28. Kaveri Steels quotes ₹69/kg, freight ₹1,500, 10 days, 30 days credit — ✓

- **Who:** buyer.rfq@scenario.test
- **Did:** `quotes.save` with `{"requestId":"$req1","rfqId":"$rfq1","vendorPartyId":"$vA","quote_ref":"Q-A-rfq1","freight":1500,"delivery_days":10,"payment_term_id":"$t30","lines":[{"request_line_id":"$rl1","rate":69}]}`
- **Answer:** done (10180 ms)
- **Edit log:** purchase.rfq update (9d864449); purchase.supplier_quote insert (8c3448b2); purchase.supplier_quote_line insert (6e25aaed)
- **Worked by hand:** 1,000 × 69 = 69,000 + 1,500 = 70,500 landed.

### 29. Malabar TMT Traders quotes ₹67.50/kg, freight ₹2,500, 7 days, 45 days credit — ✓

- **Who:** buyer.rfq@scenario.test
- **Did:** `quotes.save` with `{"requestId":"$req1","rfqId":"$rfq1","vendorPartyId":"$vB","quote_ref":"Q-B-rfq1","freight":2500,"delivery_days":7,"payment_term_id":"$t45","lines":[{"request_line_id":"$rl1","rate":67.5}]}`
- **Answer:** done (9542 ms)
- **Edit log:** purchase.supplier_quote insert (51b826a5); purchase.supplier_quote_line insert (95e89d61)
- **Worked by hand:** 1,000 × 67.50 = 67,500 + 2,500 = 70,000 landed.

### 30. Sahyadri Rebars quotes ₹68/kg, no freight, 14 days, 60 days credit — ✓

- **Who:** buyer.rfq@scenario.test
- **Did:** `quotes.save` with `{"requestId":"$req1","rfqId":"$rfq1","vendorPartyId":"$vC","quote_ref":"Q-C-rfq1","freight":0,"delivery_days":14,"payment_term_id":"$t60","lines":[{"request_line_id":"$rl1","rate":68}]}`
- **Answer:** done (8957 ms)
- **Edit log:** purchase.supplier_quote insert (eeb8e784); purchase.supplier_quote_line insert (d9faecc6)
- **Worked by hand:** 1,000 × 68 = 68,000 landed: the lowest.

### 31. Compare and choose: the sheet for the one item — ✓

RFQ 1 is left here, with its quotes in: open it on the RFQ screen and tap Compare and choose to see the sheet, try other weights and award.

- **Who:** buyer.rfq@scenario.test
- **Did:** `rfq.evaluate` with `{"id":"$rfq1"}`
- **Answer:** done (612 ms)
- **Kept:** wD = `40`, wP = `20`, wV = `40`, low1 = `Sahyadri Rebars`, cRank = `1`, cScore = `33`, aScore = `63`, bScore = `72` and 3 more
- **Worked by hand:** Landed: Sahyadri 68,000 (rank 1), Malabar 70,000, Kaveri 70,500. Delivery days 7, 10, 14 → Malabar 100, Kaveri 57, Sahyadri 0. Credit 45, 30, 60 days → Sahyadri 100, Malabar 50, Kaveri 0. Weights 40/20/40 from the settings; Sahyadri has no rating, so its score uses delivery and credit only (60 of the 100).
- **Expected:** {"vars":{"wD":40,"wP":20,"wV":40,"low1":"Sahyadri Rebars","cRank":1,"bDelPts":40,"itemLow":67.5}} — met

### 32. Production asks for 500 kg more — ✓

- **Who:** req.rfq@scenario.test
- **Did:** `requests.save` with `{"source":"production_store","lines":[{"item_id":"$itemId","qty":500}],"submit":true,"confirmDuplicate":true}`
- **Answer:** done (8115 ms)
- **Kept:** req2 = `0dcad945-ad61-4b67-88e1-82b296d0b4f1`, rl2 = `02af55b9-9e34-4cd1-bed7-76805b53ec1f`
- **Edit log:** mdm.number_series update (52a87fab); purchase.purchase_request insert (0dcad945); purchase.purchase_request_line insert (02af55b9)

### 33. Purchase makes a second RFQ to the same three — ✓

- **Who:** buyer.rfq@scenario.test
- **Did:** `rfq.save` with `{"requestId":"$req2","vendorPartyIds":["$vA","$vB","$vC"],"reply_by":"2026-12-02"}`
- **Answer:** done (9146 ms)
- **Kept:** rfq2 = `cb742735-1435-448a-a054-723087048e93`, rfq2Ver = `1`
- **Edit log:** mdm.number_series update (4e776232); purchase.rfq insert (cb742735)

### 34. Purchase sends it — ✓

- **Who:** buyer.rfq@scenario.test
- **Did:** `rfq.issue` with `{"id":"$rfq2","version":"$rfq2Ver"}`
- **Answer:** done (8267 ms)
- **Kept:** rfq2Ver = `2`
- **Edit log:** purchase.rfq update (cb742735); purchase.rfq dispatch (cb742735)

### 35. Kaveri Steels: ₹69/kg, freight ₹800, 5 days, 30 days credit — ✓

- **Who:** buyer.rfq@scenario.test
- **Did:** `quotes.save` with `{"requestId":"$req2","rfqId":"$rfq2","vendorPartyId":"$vA","quote_ref":"Q-A-rfq2","freight":800,"delivery_days":5,"payment_term_id":"$t30","lines":[{"request_line_id":"$rl2","rate":69}]}`
- **Answer:** done (8850 ms)
- **Edit log:** purchase.rfq update (cb742735); purchase.supplier_quote insert (c83d744e); purchase.supplier_quote_line insert (045d4562)
- **Worked by hand:** 500 × 69 = 34,500 + 800 = 35,300.

### 36. Malabar TMT Traders: ₹68/kg, freight ₹900, 4 days, 45 days credit — ✓

- **Who:** buyer.rfq@scenario.test
- **Did:** `quotes.save` with `{"requestId":"$req2","rfqId":"$rfq2","vendorPartyId":"$vB","quote_ref":"Q-B-rfq2","freight":900,"delivery_days":4,"payment_term_id":"$t45","lines":[{"request_line_id":"$rl2","rate":68}]}`
- **Answer:** done (7769 ms)
- **Edit log:** purchase.supplier_quote insert (f4e12737); purchase.supplier_quote_line insert (3890297d)
- **Worked by hand:** 500 × 68 = 34,000 + 900 = 34,900.

### 37. Sahyadri Rebars: ₹68.50/kg, no freight, 12 days, 60 days credit — ✓

- **Who:** buyer.rfq@scenario.test
- **Did:** `quotes.save` with `{"requestId":"$req2","rfqId":"$rfq2","vendorPartyId":"$vC","quote_ref":"Q-C-rfq2","freight":0,"delivery_days":12,"payment_term_id":"$t60","lines":[{"request_line_id":"$rl2","rate":68.5}]}`
- **Answer:** done (9552 ms)
- **Edit log:** purchase.supplier_quote insert (b4daa6d9); purchase.supplier_quote_line insert (d4b16262)
- **Worked by hand:** 500 × 68.50 = 34,250: the lowest landed.

### 38. Open RFQ 2 with its quotes — ✓

- **Who:** buyer.rfq@scenario.test
- **Did:** `rfq.get` with `{"id":"$rfq2"}`
- **Answer:** done (7256 ms)
- **Kept:** rfq2Ver = `3`

### 39. Purchase gives this RFQ its own weights: delivery 60, credit 10, vendor 30 — ✓

The store is short, so delivery counts most this time. The weights are recorded on the RFQ and in the edit log.

- **Who:** buyer.rfq@scenario.test
- **Did:** `rfq.weights` with `{"id":"$rfq2","version":"$rfq2Ver","weights":{"delivery":60,"payment":10,"vendor":30}}`
- **Answer:** done (9092 ms)
- **Kept:** w2D = `60`
- **Edit log:** purchase.rfq update (cb742735); purchase.rfq update (cb742735)
- **Expected:** {"vars":{"w2D":60}} — met

### 40. Compare and choose with these weights — ✓

- **Who:** buyer.rfq@scenario.test
- **Did:** `rfq.evaluate` with `{"id":"$rfq2"}`
- **Answer:** done (1177 ms)
- **Kept:** low2 = `Sahyadri Rebars`, best2 = `Kaveri Steels`, bLanded = `34900`, cLanded = `34250`, b2Score = `82`
- **Worked by hand:** Landed: Sahyadri 34,250 (lowest), Malabar 34,900, Kaveri 35,300. Delivery 4, 5, 12 days → Malabar 100, Kaveri 88, Sahyadri 0.
- **Expected:** {"vars":{"low2":"Sahyadri Rebars","bLanded":34900,"cLanded":34250}} — met

### 41. Open the RFQ to award — ✓

- **Who:** buyer.rfq@scenario.test
- **Did:** `rfq.get` with `{"id":"$rfq2"}`
- **Answer:** done (2061 ms)
- **Kept:** qB = `f4e12737-e94c-492b-b247-6a65668ae9f4`, rfq2Ver2 = `4`

### 42. Purchase tries to award Malabar without a reason — ✓

Malabar is not the lowest landed cost (₹650 more).

- **Who:** buyer.rfq@scenario.test
- **Did:** `rfq.award` with `{"id":"$rfq2","version":"$rfq2Ver2","quoteId":"$qB","as":"purchase_order"}`
- **Answer:** refused — reason: This is not the lowest landed cost (₹34250.00): say why (327 ms)
- **Expected:** {"ok":false,"field":"reason"} — met

### 43. Purchase awards Malabar TMT Traders with the reason — ✓

- **Who:** buyer.rfq@scenario.test
- **Did:** `rfq.award` with `{"id":"$rfq2","version":"$rfq2Ver2","quoteId":"$qB","as":"purchase_order","reason":"Delivers in 4 days against 12; the store runs out next week; ₹650 more accepted"}`
- **Answer:** done (30522 ms)
- **Kept:** poId = `d9a2c0a0-3b9d-494b-a1b8-33487134aa0f`
- **Edit log:** purchase.rfq update (cb742735); purchase.supplier_quote update (c83d744e); purchase.supplier_quote update (f4e12737); purchase.supplier_quote update (b4daa6d9); purchase.rfq award (cb742735); mdm.number_series update (5b3a5bad); purchase.purchase_order insert (d9a2c0a0); purchase.po_line insert (ac84ba6c); purchase.purchase_request_line update (02af55b9); purchase.purchase_request update (0dcad945)

### 44. Purchase sends the purchase order made from the award — ✓

- **Who:** buyer.rfq@scenario.test
- **Did:** `po.submit` with `{"id":"$poId"}`
- **Answer:** done (17686 ms)
- **Kept:** poNo = `PO/2026-27/0007`, poStatus = `approved`, poTotal = `40120`
- **Edit log:** purchase.purchase_order update (d9a2c0a0); mdm.item update (79359664); wf.notification insert (29fc4d11)
- **Worked by hand:** 500 × 68 = 34,000 + 18 % GST 6,120 = 40,120 (the freight is the vendor's to bill on the order or with the goods).

### 45. Count the quotes on RFQ 2 — ✓

- **Who:** the DigiTrans account
- **Did:** `@count` with `{"table":"purchase.supplier_quote","field":"rfq_id","value":"$rfq2"}`
- **Answer:** read (249 ms)
- **Kept:** q2n = `3`
- **Expected:** {"vars":{"q2n":3}} — met

### 46. Closing checks: books, stock and the nightly integrity check — ✓

- **Who:** the DigiTrans account
- **Did:** `@integrity` with `{}`
- **Answer:** read (6851 ms)
- **Kept:** problems = `[]`, booksDiff = `0`, stockDiff = `0`

## 3. Verification

- Saves made: 39; every one found in the edit log: yes
- Books balance (debits − credits): ₹0 ✓
- Stock account − stock value: ₹0 ✓
- Nightly integrity check: no problems ✓

## 4. Findings

None: every step did what was expected.
- Slow steps (over 5 s): 1 (9.7 s), 3 (10.7 s), 4 (12.5 s), 5 (11.7 s), 6 (11 s), 7 (11.8 s), 9 (10.5 s), 10 (18.5 s), 11 (15.8 s), 12 (11.1 s), 13 (17.4 s), 14 (8.6 s), 15 (5.8 s), 16 (10 s), 17 (5.9 s), 18 (13 s), 19 (13.1 s), 20 (34.3 s), 21 (11.6 s), 22 (11.7 s), 23 (16.5 s), 24 (10.5 s), 25 (19.8 s), 26 (8.2 s), 27 (8.2 s), 28 (10.2 s), 29 (9.5 s), 30 (9 s), 32 (8.1 s), 33 (9.1 s), 34 (8.3 s), 35 (8.9 s), 36 (7.8 s), 37 (9.6 s), 38 (7.3 s), 39 (9.1 s), 43 (30.5 s), 44 (17.7 s), 46 (6.9 s)

## 5. Run it again

```powershell
npm run scenarios -- cases/rfq-compare.js --target test
```
