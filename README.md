# FolioLedger

Track cashflow, holdings, and net worth in one personal ledger.

FolioLedger เป็น personal ledger แบบ HTML/CSS/JS ธรรมดา สำหรับบันทึกรายรับ รายจ่าย cash movement บัตรเครดิต สินเชื่อ holdings และ net worth โดยใช้ Google Sheet เป็น database ผ่าน Google Apps Script Web App

## สิ่งที่มีใน MVP ปัจจุบัน

- `index.html` หน้าแอพหลัก
- `styles.css` visual system แบบ modern pastel finance พร้อม desktop-first navigation และ responsive fallback
- `app.js` จัดการ dashboard, pending drafts, validation, edit ก่อน upload, local history, settings sync และ Google Sheet upload
- `apps-script/Code.gs` endpoint สำหรับ append transactions, backup settings และ read settings ผ่าน JSONP
- `AGENTS.md` และ `docs/` เป็นเอกสารนำทางสำหรับ AI agents / contributors เพื่อลดการอ่าน code ทั้งโปรเจกต์ซ้ำ

## For AI agents / contributors

เริ่มจาก `AGENTS.md` ก่อนทุกครั้ง แล้วค่อยเปิด docs หรือ code เฉพาะส่วนที่เกี่ยวกับงาน:

- Architecture และ security/deploy context: `docs/ARCHITECTURE.md`
- Local storage, Sheet schema, transaction shape และ Dashboard formulas: `docs/DATA_MODEL.md`
- Flow ของ Cash, Credit Card, Loan, Investment, Transfer, Initial Data, Upload, History และ Settings: `docs/APP_FLOWS.md`
- Scenario สำหรับเช็ก logic และ browser smoke test: `docs/TEST_SCENARIOS.md`
- Roadmap/future features: `docs/ROADMAP.md`

เป้าหมายคือให้ agent รู้ว่า change แต่ละประเภทควรอ่าน function/ไฟล์ไหนก่อน ไม่ต้องเปิด `app.js` ทั้งไฟล์ทุกครั้ง

ตัวอย่าง prompt สำหรับเริ่มงานใหม่แบบให้ประหยัด context:

```text
Read AGENTS.md first and only inspect relevant docs/code.

I want to add Transfer support for FX/cross-currency transfers, for example:
Dime THB 3500 THB -> Dime USD 100 USD.

Discuss/plan first.
```

ถ้าต้องการให้ agent วางแผนก่อนและยังไม่แก้ code ให้เขียนให้ชัด:

```text
Read AGENTS.md first and only inspect relevant docs/code.

Discuss/plan first. ยังไม่ต้อง implement และยังไม่ต้องแก้ code.
ผมอยากเพิ่ม Transfer ให้รองรับ FX/cross-currency เช่น:
Dime THB 3500 THB -> Dime USD 100 USD

ช่วยดูว่าเกี่ยวกับ data model, dashboard formula, Google Sheet schema,
validation, upload/history และ test ยังไงบ้าง
```

ถ้ามีแผนที่ approve แล้วและต้องการให้ลงมือแก้ ให้ใช้สัญญาณนี้:

```text
Read AGENTS.md first and only inspect relevant docs/code.

PLEASE IMPLEMENT THIS PLAN:
<paste approved plan here>
```

ถ้าต้องการเพิ่ม End-to-End test ให้เริ่มจาก local-only flow ก่อน:

```text
Read AGENTS.md first and only inspect relevant docs/code.

ช่วยเพิ่ม Playwright E2E test สำหรับ FolioLedger โดยเริ่มจาก local-only flow:
1. ตั้งค่า cash/investment settings
2. เพิ่ม opening cash
3. ทำ transfer
4. เช็ก dashboard net asset
```

คำสำคัญที่ใช้คุมพฤติกรรม agent:

- `Discuss/plan first` = วางแผนก่อน
- `ยังไม่ต้อง implement` หรือ `ยังไม่ต้องแก้ code` = ห้ามแก้ไฟล์
- `PLEASE IMPLEMENT THIS PLAN:` = แผนผ่านแล้ว ลงมือแก้ได้
- `Read AGENTS.md first and only inspect relevant docs/code` = เริ่มจากคู่มือ agent และเปิดเฉพาะส่วนที่เกี่ยวข้อง

## Flow หลัก

Navigation ใช้ full-height desktop app sidebar พร้อม outline icons และจัดกลุ่มตามงานเป็น `Overview`, `Record`, `Liabilities`, `Activity` และ `Manage` ส่วนจอแคบใช้แถบ navigation แนวนอนที่เลื่อนได้โดย label ไม่ซ้อนกัน หน้า Dashboard มี quick actions สำหรับ `New transaction`, `Review drafts` และ `View history`; แต่ละ action เปิดหน้า Cash, Upload และ History ตามลำดับโดยไม่เปลี่ยน transaction logic

1. กรอก `Cash`, `Investment`, `Transfer`, `Loan`, credit card payment, opening balance, opening card debt, opening loan หรือ opening investment holding
2. กด Save เพื่อเก็บเป็น pending draft ใน browser
3. ไปหน้า `Upload` เพื่อตรวจ validation
4. กด `Confirm & Upload to Google Sheet`
5. เมื่อ browser ส่ง upload request ได้ รายการจะย้ายไป `History` พร้อมสถานะ `Upload requested`; ต้องกดโหลดจาก Google Sheet จึงจะยืนยัน remote history ได้

Transaction ที่อยู่ใน pending สามารถกด `Edit` ได้ แต่รายการที่อยู่ใน uploaded history จะแก้ไม่ได้ใน MVP นี้
ทั้ง pending และ uploaded local history สามารถลบออกจาก browser ได้ แต่การลบ uploaded local history จะไม่ลบแถวที่เคยส่งเข้า Google Sheet แล้ว

หน้า `Dashboard` สรุปจากข้อมูล local ทั้ง `pending + uploaded` โดยให้ Net Asset Estimate, Total Assets และ Total Liabilities เป็นภาพรวมหลัก พร้อม setup checklist, data scope, latest ledger record, Sheet refresh status, currency scope, asset composition, pending draft strip, recent activity 5 รายการล่าสุด และ drilldowns ไปยังรายละเอียดที่เกี่ยวข้อง ทั้งหมดนี้ยังใช้ cost basis และไม่มี FX conversion; ถ้ามี asset balance ติดลบหรือหลายสกุลเงิน ระบบจะไม่แสดงเปอร์เซ็นต์ composition เพื่อไม่ให้สื่อความหมายผิด

หน้า `History` มีปุ่ม `Load Uploaded From Google Sheet` สำหรับดึง transaction ที่ upload แล้วกลับมาเก็บเป็น uploaded local history แบบ manual แต่ Dashboard ยังไม่ได้อ่าน Google Sheet โดยตรงใน MVP นี้

หน้า `Initial Data` ใช้สร้าง opening balance, opening credit card debt, opening loan และ opening investment holding เป็น pending transaction เช่น cash account เริ่มต้น 500 THB, investment cash account เริ่มต้น 5,000 THB หรือ BTC 0.01 units ที่มี cost basis 10,000 THB และมีส่วน `Local Data Management` สำหรับล้างข้อมูล local แบบแยกประเภท

หน้า `Transfer` ใช้บันทึกการย้ายเงินระหว่าง `Cash` และ `Investment Cash` ได้ทุกทิศทาง เช่น Dime THB -> KBank, Dime THB -> Binance TH หรือ Binance TH -> Dime THB โดย transfer เป็น internal movement ไม่ใช่ income/expense

หน้า `Credit Card` แสดงยอดค้างและ available credit แยกตามบัตร พร้อมฟอร์มจ่ายบัตร การรูดบัตรบันทึกจากหน้า `Cash` โดยเลือก `Payment Source = Credit Card`; รายการนี้เพิ่ม expense และหนี้บัตรแต่ไม่ลด cash และรองรับรายการผ่อนแบบไม่มีดอกเบี้ยหรือ Flat-rate Interest รายเดือน/รายปี ส่วนการจ่ายบัตรลด cash และหนี้โดยไม่เพิ่ม expense ซ้ำ

หน้า `Loan` ใช้ติดตามสินเชื่อส่วนบุคคลแบบมีกำหนดระยะเวลา (fixed-term personal loan) ตั้งแต่รับเงินกู้ บันทึกยอดหนี้เดิม ชำระงวดปกติ โป๊ะเงินต้น และปิดบัญชี โดย MVP คำนวณตารางประมาณการแบบลดต้นลดดอกเป็นรายเดือน อัตราดอกเบี้ยกรอกเป็นรายปีหรือรายเดือนได้ ยอดจริงจากแอพ/statement ของผู้ให้กู้มีสิทธิ์เหนือค่าประมาณของ FolioLedger เสมอ

## Local storage keys

- `assetTrackerPendingTransactions`
- `assetTrackerUploadedTransactions`
- `assetTrackerCashSettings`
- `assetTrackerCreditCardSettings`
- `assetTrackerInvestmentSettings`
- `assetTrackerLoanSettings`
- `assetTrackerEndpoint`
- `assetTrackerWriteToken`

แอพไม่ migrate transaction จาก app เก่าอัตโนมัติแล้ว ให้สร้าง opening balances เองในหน้า `Initial Data`

## Google Sheet tabs

Apps Script จะสร้าง tab เหล่านี้ให้เมื่อเรียก `setupSheets()` หรือเมื่อมีข้อมูลแรกเข้ามา

- `cash_transactions`
- `investment_transactions`
- `account_movements`
- `investment_opening_holdings`
- `loan_transactions`
- `settings`

## วิธีตั้งค่า Google Sheet

1. สร้าง Google Sheet ใหม่
2. เปิด `Extensions > Apps Script`
3. วางโค้ดจาก `apps-script/Code.gs`
4. ตั้งค่า `APP_CONFIG.writeToken` เป็น secret ส่วนตัวก่อน deploy จริง และห้าม commit token จริงขึ้น GitHub
5. กด Save
6. Run function `setupSheets` หนึ่งครั้ง แล้วอนุญาต permission
7. Deploy ด้วย `Deploy > New deployment > Web app`
8. ตั้งค่า `Execute as: Me`
9. ตั้งค่า access เป็นแบบที่ browser ของคุณเรียก endpoint ได้ เช่น `Anyone with the link` สำหรับ MVP ส่วนตัว และต้องใช้ร่วมกับ write token
10. Copy Web App URL ที่ลงท้ายด้วย `/exec`
11. เปิดแอพ แล้วใส่ URL และ write token ในหน้า `Settings`
12. กด `Validate Connection` เพื่อตรวจว่า browser เรียก Apps Script endpoint ได้และ token ถูกต้อง

## Public GitHub safety checklist

- `apps-script/Code.gs` ใน repo ควรเก็บ `APP_CONFIG.writeToken` เป็นค่าว่างเท่านั้น
- ตั้ง write token จริงเฉพาะใน Apps Script editor ของ deployment ส่วนตัว
- อย่า commit Web App URL จริง, token จริง, `.env`, log, หรือไฟล์ local ของเครื่อง
- ก่อน publish ให้ค้นหา repo ว่าไม่มี secret หรือ endpoint จริงหลุดอยู่

## Settings

หน้า `Settings` แยกเป็นหมวด:

- Income Categories
- Expense Categories
- Cash Accounts
- Credit Card Catalog: Name, Issuer/Bank, Network, Card Product/Type, Credit Limit, Currency, Last 4 digits และ Active
- Investment Assets Catalog
- Investment Cash Accounts
- Asset Holding Accounts
- Loan Catalog
- Google Sheet

Cash, credit card, investment และ loan settings เก็บใน browser แยกกันด้วย key `assetTrackerCashSettings`, `assetTrackerCreditCardSettings`, `assetTrackerInvestmentSettings` และ `assetTrackerLoanSettings`

แอพไม่เก็บเลขบัตรเต็มหรือ CVV เมื่ออัปเกรดเป็นรุ่นนี้ `Credit Card` จะถูกเอาออกจาก Cash Accounts และ local pending/uploaded transaction เก่าที่อ้าง account ชื่อนี้ในฐานะ cash source/account จะถูกลบ ส่วนแถวเดิมใน Google Sheet จะไม่ถูกลบและจะถูกกรองไม่ให้โหลดกลับเข้า local history

Endpoint และ write token ถูกเก็บไว้ใน browser localStorage ของเครื่องที่ใช้งาน จึงถือเป็น local secret: อย่าใช้เครื่องสาธารณะ, อย่าแชร์ browser profile, และกด `Clear All Local Data` เมื่อต้องการล้าง endpoint/token ออกจาก browser

Investment catalog จัดการผ่าน table editor ในหน้า `Settings` โดยมี `Code`, `Name`, และ `Type`
`Investment Cash Accounts` ใช้สำหรับเงินสดหรือ buying power ที่อยู่ใน platform ลงทุน ส่วน `Asset Holding Accounts` ใช้สำหรับ account/platform ที่ถือ asset อยู่จริง
Cash/investment dropdown configuration อยู่ในหน้า `Settings`; หน้า `Initial Data` เป็นข้อมูลยอดเริ่มต้น ไม่ใช่ settings import

ถ้ามี Apps Script endpoint:

- กด `Save Settings` จะ backup settings ลง tab `settings`
- เปิดแอพครั้งต่อไปจะ pull settings จาก Google Sheet ด้วย JSONP action `getSettings`
- กด `Validate Connection` จะเรียก JSONP action `ping` และแสดงผลตอบกลับในหน้า Settings
- remote settings จะ override local settings เฉพาะกรณี remote มีรายการอยู่จริง

## Upload feedback

หน้า `Upload` ใช้ภาษาที่สะท้อนข้อจำกัดของ browser หลังส่ง request:

- `Upload request sent` เมื่อ request ถูกส่งและรายการย้ายเข้า uploaded history ใน browser แต่ยังยืนยัน Google Sheet ไม่ได้
- ถ้าบางรายการส่ง request ไม่สำเร็จ ระบบจะแสดงจำนวนที่ยังเป็น local draft

Upload write path ยังใช้ `no-cors` สำหรับ Apps Script POST ดังนั้น browser จะอ่าน response body ของ append ไม่ได้ สถานะใน UI จึงแยกเป็น `Local draft`, `Upload requested` และ `Loaded from Sheet` โดยสถานะสุดท้ายเกิดจากการอ่าน row กลับมาจาก Google Sheet เท่านั้น

Architecture นี้เหมาะกับ personal MVP เท่านั้น ไม่ใช่ multi-user production security model เพราะ JSONP read path และ `no-cors` write path ใช้ bearer token ที่อยู่ใน browser ถ้าจะเปิดให้คนอื่นใช้จริงควรย้ายไป backend/proxy หรือ auth flow ที่เหมาะสมกว่า

Setting keys ใน Google Sheet:

- `cash_dropdown_options`
- `credit_card_options`
- `investment_dropdown_options`
- `loan_options`

## Personal Loan MVP

Loan Catalog เก็บข้อมูลสัญญาสินเชื่อส่วนบุคคลแบบ fixed-term เช่น ชื่อสินเชื่อ ผู้ให้กู้ สกุลเงิน อัตราดอกเบี้ย หน่วยอัตรา (`annual` หรือ `monthly`) จำนวนงวด วันที่เริ่ม/ครบกำหนดงวดแรก ค่างวดตามสัญญา (ถ้ามี) และสถานะ ส่วนบัญชี cash กับเงินต้นจะเก็บใน transaction ที่เกิดขึ้นจริง ระบบรองรับเฉพาะ fixed reducing-balance ที่คิดดอกเบี้ยเป็นรายเดือนใน MVP นี้

Loan transaction event types:

- `disbursement`: รับเงินต้นเข้าบัญชี cash ทำให้ cash และ loan liability เพิ่มเท่ากัน
- `opening_balance`: ตั้งยอดหนี้ที่มีอยู่ก่อนเริ่มใช้ FolioLedger โดยไม่เพิ่ม cash
- `regular_payment`: ชำระงวดปกติ แยกเงินต้น ดอกเบี้ย และค่าธรรมเนียม
- `extra_payment`: โป๊ะเงินต้นเพิ่มเติม และคำนวณ forecast ใหม่ได้ทั้งแบบคงค่างวดเพื่อลดจำนวนงวด หรือคงจำนวนงวดเพื่อลดค่างวด
- `settlement`: ปิดบัญชีด้วยยอดปิดจริงจากผู้ให้กู้

Payment Estimate เป็นเพียง forecast จากยอดเงินต้นคงเหลือ อัตรารายเดือน และจำนวนงวดที่เหลือ โดยใช้สูตรค่างวดแบบ amortizing loan:

`Payment = P × r × (1 + r)^n / ((1 + r)^n - 1)`

โดย `P` คือเงินต้นคงเหลือ, `r` คืออัตราต่อเดือน (`annual / 12` เมื่อกรอกอัตรารายปี) และ `n` คือจำนวนงวดที่เหลือ; ถ้า `r = 0` ให้ใช้ `Payment = P / n`

เมื่อผู้ใช้มีตัวเลขจากแอพหรือ statement ควรบันทึก actual payment พร้อม principal, interest, fee และ outstanding balance จริงใน allocation mode `exact` ถ้ามีเพียงยอดจ่ายรวม ระบบใช้ mode `estimate` เพื่อจัดสรร principal/interest โดยประมาณ และต้องแสดงสถานะว่าเป็นค่าประมาณจนกว่าจะ reconcile ด้วยยอดคงเหลือจริง ยอดคงเหลือที่ผู้ให้กู้รายงานจะเป็น checkpoint ที่ปรับ liability ได้ทั้งขึ้นและลง การปิดบัญชีต้องใช้ lender settlement quote, ยอดคงเหลือที่รายงานเป็นศูนย์ และบันทึกเลขอ้างอิง/รายละเอียด quote ใน Note เพราะอาจมีดอกเบี้ยค้างรายวัน ค่าธรรมเนียม หรือส่วนลดที่สูตรรายเดือนไม่ทราบ

Loan Catalog ใน MVP ใช้ได้ครั้งละหนึ่งสกุลเงินร่วมกัน และควรเป็นสกุลเดียวกับ cash/investment ที่นำมารวมใน Dashboard เพราะ FolioLedger ยังไม่มี FX conversion; การบวกยอดต่างสกุลเงินเข้าด้วยกันจะทำให้ Net Asset ไม่มีความหมาย

## Investment fields

- `Action` รองรับเฉพาะ `Buy` ใน MVP นี้
- `Asset Code / Ticker` เป็น dropdown จาก Investment Assets Catalog
- เมื่อเลือก asset code แอพจะเติม `Asset Name` และ `Asset Type` ให้จาก catalog
- `Source Type` เลือกประเภทแหล่งเงินที่จะถูกตัด: `Cash` หรือ `Investment Cash`
- `Source Wallet / Platform` คือ wallet หรือ platform ที่ถูกตัดเงิน โดย dropdown จะเปลี่ยนตาม `Source Type`
- `Asset Holding Account` คือ account/platform ที่ asset ไปถืออยู่ เช่น Binance TH หรือ broker
- `Source Wallet / Platform` และ `Asset Holding Account` อาจเป็นชื่อเดียวกันได้ เช่น Binance TH เพราะเป็น platform เดียวกันแต่คนละ bucket: cash/buying power -> asset holding
- `Units` รองรับทศนิยม 8 ตำแหน่ง เช่น Bitcoin satoshi-level
- `NAV / Price per Unit` คือราคาต่อหน่วย ไม่ใช่เงินรวม
- `Amount / Cost` คือเงินจริงที่ลงทุน รวม fee, rounding หรือส่วนต่างที่เกิดขึ้นจริง
- `Calculated Amount` คือค่าอ้างอิงจาก `units * NAV/price + fee`
- ใน Google Sheet column `total_amount` เก็บค่า `Amount / Cost` ที่ผู้ใช้กรอก
- ใน Google Sheet column `calculated_amount` เก็บค่า `Calculated Amount`
- การคำนวณ `Calculated Amount` ใช้ decimal-safe helper เพื่อเลี่ยง floating-point rounding ในเคสหน่วยย่อย เช่น crypto

## Dashboard formulas

Dashboard ใช้แนวคิดทาง financial แยก `balance` และ `flow` ออกจากกัน:

- `Balance` คือยอดคงเหลือ ณ เวลาใดเวลาหนึ่ง เช่น opening cash หรือ ending cash
- `Flow` คือเงินที่ไหลเข้า/ออกหลังจากเริ่ม track เช่น income, expense หรือ investment buy cost

Metrics หลัก:

- `Opening Cash` = รวม opening balance ที่ `account_group = cash`
- `Opening Platform Cash` = รวม opening balance ที่ `account_group = investment_cash`
- `Opening Holdings at Cost` = รวม opening investment holdings จาก `cost_basis`
- `Cash Inflow` = รวม `cash_transactions` ที่ `type = income`
- `Cash-account Expense` = expense transaction ที่จ่ายจาก cash account
- `Credit Card Expense` = ยอดชำระรวมของ expense transaction ที่ใช้ credit card; รายการผ่อนมีดอกเบี้ยใช้เงินต้น + ดอกเบี้ยทั้งหมด
- `Credit Card Payment Cash Outflow` = รวมยอดจ่ายบัตรจาก cash account
- `Loan Payment Cash Outflow` = รวม `total_amount` ของ `regular_payment + extra_payment + settlement`
- `Cash Outflow` = `Cash-account Expense + Credit Card Payment Cash Outflow + Loan Payment Cash Outflow`
- `Credit Card Outstanding` = opening card debt + card expenses (รวมดอกเบี้ย Flat Rate ทั้งหมด) - card payments
- `Buy from Cash` = buy cost ที่ `source_cash_group = cash`
- `Buy from Platform Cash` = buy cost ที่ `source_cash_group = investment_cash`
- `Total Buy` = `Buy from Cash + Buy from Platform Cash`
- `Transfer In/Out` = transfer movement ที่ย้ายเงินเข้า/ออก account group นั้น
- `Cash Balance` = `Opening Cash + Cash Inflow - Cash Outflow - Buy from Cash + Transfer In - Transfer Out`
- `Platform Cash Balance` = `Opening Platform Cash - Buy from Platform Cash + Transfer In - Transfer Out`
- `Investment Holdings at Cost` = `Opening Holdings at Cost + Total Buy`
- `Loan Principal Outstanding` = เงินต้นจาก `disbursement + opening_balance` ลบเงินต้นจริง/ประมาณการที่จัดสรรให้ `regular_payment + extra_payment + settlement` โดยผลลัพธ์ไม่ต่ำกว่า 0
- `Loan Interest Expense` = ดอกเบี้ยที่จัดสรรจาก loan payments
- `Loan Fee Expense` = ค่าธรรมเนียมจาก loan payments
- `Total Expense` = `Cash-account Expense + Credit Card Expense + Loan Interest Expense + Loan Fee Expense` โดยไม่รวม credit card payment และเงินต้น loan ที่จ่ายคืน
- `Total Liabilities` = `Credit Card Outstanding + Loan Principal Outstanding`
- `Net Asset Estimate` = `Cash Balance + Platform Cash Balance + Investment Holdings at Cost - Credit Card Outstanding - Loan Principal Outstanding`

Investment buy เป็น asset conversion/transfer: cash/platform cash ลดลง แต่ investment asset เพิ่มขึ้นด้วย cost basis เดียวกัน จึงไม่ควรทำให้ `Net Asset Estimate` ลดลงในรอบนี้. `Platform Cash` ไม่ใช่ asset cost basis; มันคือเงินสดหรือ buying power ที่ยังค้างอยู่ใน broker/exchange/fund app

Ledger-ready cash movement:

- `Cash -> Investment Asset`: source group เป็น `Cash`, cash account ลด และ investment cost basis เพิ่ม
- `Investment Cash -> Investment Asset`: source group เป็น `Investment Cash`, investment cash ลด และ investment cost basis เพิ่ม
- `Cash -> Cash`: cash balance ย้ายระหว่าง cash accounts
- `Cash -> Investment Cash`: cash balance ลด และ platform cash balance เพิ่ม
- `Investment Cash -> Cash`: platform cash balance ลด และ cash balance เพิ่ม
- `Investment Cash -> Investment Cash`: platform cash balance ย้ายระหว่าง platform cash accounts

Transfer และ credit card payment ไม่เพิ่ม Expense การจ่ายบัตรลด Cash และหนี้เท่ากันจึงไม่เปลี่ยน Net Asset ด้วยตัวเอง

การรับเงินกู้ทำให้ cash และ liability เพิ่มเท่ากันจึงไม่เปลี่ยน Net Asset; การจ่ายเงินต้นทำให้ cash และ liability ลดเท่ากัน; ดอกเบี้ยและค่าธรรมเนียมเป็น expense และลด Net Asset ส่วน opening loan เพิ่มเฉพาะ liability จึงลด Net Asset

`Net Asset Estimate` ยังเป็น cost-basis estimate ไม่ใช่ market value เพราะ MVP นี้ยังไม่มี latest NAV/price source, other assets, sell หรือ dividend logic แบบเต็ม บ้านและรถจึงยังไม่อยู่ใน Loan MVP: การบันทึกหนี้บ้าน/รถโดยไม่มีสินทรัพย์คู่กันจะทำให้ net asset ติดลบโดยไม่สะท้อนฐานะจริง

## Credit Card behavior

- บัตรต้องตั้งค่าใน `Credit Card Catalog` ก่อนใช้งาน และ transaction/payment ต้องใช้สกุลเงินเดียวกับบัตร
- Income รับเข้า Cash Account เท่านั้น; Credit Card ใช้เป็น payment source ของ Expense
- `Pay Credit Card` ใช้ Cash Account เป็นแหล่งจ่าย และอนุญาตให้ยอดค้างติดลบได้กรณีจ่ายเกิน/มีเครดิต
- `Opening Credit Card Balance` อยู่ในหน้า `Initial Data` และเพิ่มหนี้โดยไม่เพิ่ม expense ของช่วงที่เริ่ม track
- `Purchase Mode = Installment` เลือกได้ทั้ง `No Interest` และ `Flat-rate Interest` โดยอัตราดอกเบี้ยเป็นรายเดือนหรือรายปี
- สูตรรายเดือนคือ `เงินต้น × อัตรา% × จำนวนเดือน`; สูตรรายปีคือ `เงินต้น × อัตรา% × จำนวนเดือน ÷ 12`
- แอพเก็บเงินต้น ดอกเบี้ยรวม ยอดชำระรวม และยอดต่องวดโดยประมาณแยกกัน แล้วรับรู้ `ยอดชำระรวม = เงินต้น + ดอกเบี้ยรวม` เป็น Expense และหนี้ทันที
- ยอดต่องวดเป็นค่าประมาณที่ปัด 2 ตำแหน่ง จึงอาจคูณจำนวนงวดแล้วต่างจากยอดชำระรวมเล็กน้อย; MVP ยังไม่ได้สร้างตารางงวดจริงหรือปรับงวดสุดท้าย
- การจ่ายบัตรยังลดหนี้รวมของบัตรและไม่ได้ allocate ไปยัง installment purchase ใดโดยอัตโนมัติ
- Flat Rate ในแอพไม่ใช่ APR/effective rate หรือ reducing-balance interest และ MVP ยังไม่รองรับ refund, statement closing/due dates หรือ cross-currency card payment

ในหน้าแอพ Dashboard จะแสดง Net Asset Estimate เป็นข้อมูลหลักคู่กับ asset composition ที่ใช้เฉพาะยอด asset ซึ่งไม่ติดลบและอยู่ในสกุลเดียวกัน มี compact setup guide, data freshness/scope, pending draft strip, actionable empty states และ recent activity 5 รายการล่าสุดที่กดไปแก้ draft หรือดู history ได้ ตามด้วย balance/liability cards, cash flow, investment activity และ account breakdowns ส่วน opening positions และสูตรหลักอยู่ใน disclosure ท้ายหน้า โดย calculation เดิมยังคงอยู่และ Total Assets ใช้ `Cash + Platform Cash + Holdings at Cost`

## Transfer fields

- `From Type` เลือก `Cash` หรือ `Investment Cash`
- `From Account` เป็น dropdown จาก settings ตาม `From Type`
- `To Type` เลือก `Cash` หรือ `Investment Cash`
- `To Account` เป็น dropdown จาก settings ตาม `To Type`
- `Amount` และ `Currency` เป็นยอดเดียวกันทั้ง source และ destination ใน MVP นี้
- ห้าม transfer ไป account เดิมแบบ type + account เดียวกัน
- รอบนี้ยังไม่รองรับ FX transfer แบบ source currency กับ destination currency คนละชุด ให้จดรายละเอียดไว้ใน `Note` ไปก่อนถ้าจำเป็น

## Initial Data fields

- `Account Group` เลือก `Cash` หรือ `Investment Cash`
- `Account` เป็น dropdown จาก cash accounts หรือ investment cash accounts ตาม group
- `Amount` คือยอดเงินเริ่มต้นของ account นั้น
- กด `Save Opening Balance` แล้วจะสร้าง pending transaction ใน `account_movements`
- `Investment Cash` คือ cash หรือ buying power ที่อยู่ใน broker/exchange/fund app และจะแสดงใน Dashboard แยกจาก asset holdings
- `Opening Investment Holding` คือ asset ที่ถืออยู่ก่อนเริ่ม track เช่น asset code, investment account, units และ opening cost basis
- `Opening Credit Card Balance` คือยอดหนี้ที่มีอยู่ก่อนเริ่ม track และบันทึกใน `account_movements`
- กด `Save Opening Holding` แล้วจะสร้าง pending transaction ใน `investment_opening_holdings`

## Data model หลัก

- รายรับรายจ่ายอยู่ใน `cash_transactions`
- การซื้อขาย asset/investment อยู่ใน `investment_transactions`
- ยอดเปิดบัญชี, transfer, opening card debt และ credit card payment อยู่ใน `account_movements`
- asset/investment ที่ถืออยู่ก่อนเริ่ม track อยู่ใน `investment_opening_holdings`
- settings backup อยู่ใน `settings`
- รายการรับเงินกู้ ยอดหนี้เริ่มต้น ชำระ โป๊ะ และปิดบัญชีอยู่ใน `loan_transactions`

แนวคิดสำคัญคือ transaction จะเป็น draft ก่อน เพื่อให้ตรวจและแก้ไขก่อนส่งเข้า Google Sheet ได้

## Future improvements

รายการด้านล่างเป็น roadmap ที่ยังไม่ได้ implement ใน MVP ปัจจุบัน:

### Accounting / Ledger

- เปลี่ยนเป็น full ledger / double-entry model เมื่อ movement ซับซ้อนขึ้น
- เพิ่ม FX transfer แบบมี source amount/currency และ destination amount/currency
- เพิ่ม transaction type สำหรับ fee แยกจาก buy amount เพื่อให้ dashboard/accounting logic ชัดขึ้น
- เพิ่มสินทรัพย์อื่น เช่น บ้านและรถ ก่อนรองรับสินเชื่อที่มีสินทรัพย์ค้ำประกัน
- เพิ่ม loan calculation แบบ flat-rate, daily accrual, variable-rate และ revolving credit

### Investment Features

- เพิ่ม sell transaction และคำนวณ units/cost basis หลังขาย
- เพิ่ม dividend / interest income จาก investment
- เพิ่ม latest NAV/price source เพื่อคำนวณ current market value แทน cost-basis estimate

### Google Sheet Sync

- Dashboard อ่าน transaction จาก Google Sheet โดยตรง ไม่ต้องโหลดเข้า local history ก่อน
- Delete/update transaction ใน Google Sheet จริง แทนการลบเฉพาะ local history
- เพิ่ม sheet schema cleanup/migration tool สำหรับ sheet ที่เคยมี header เก่าหรือ column เกิน

### Reliability & Security

- เพิ่ม reliable upload confirmation แทน `no-cors` false-positive
- ทำให้ Apps Script fail-closed ถ้ายังไม่ได้ตั้ง `APP_CONFIG.writeToken`
- ปรับ architecture ถ้าจะใช้เป็น multi-user/production app เช่น backend/proxy หรือ auth flow ที่เหมาะสมกว่า JSONP + bearer token ใน browser

### Testing / QA

- เพิ่ม End-to-End tests ด้วย Playwright เพื่อจำลอง user flow จริงผ่าน browser เช่น Settings -> Initial Data -> Transfer -> Investment -> Dashboard
- เริ่มจาก local-only E2E ก่อน โดยไม่ยิง Google Sheet จริง เพื่อเช็ก `localStorage`, validation, pending draft, edit/delete, transfer และ dashboard formulas
- แยก Google Sheet upload/read เป็น optional integration tests เพราะต้องใช้ endpoint/token จริงและอาจช้าหรือไม่ stable เท่า local browser tests
- เพิ่ม scenario สำคัญ เช่น BTC units 8 decimals, investment buy จาก Cash/Investment Cash, transfer ทุกทิศทาง และ opening holdings cost basis

### Dashboard

- เพิ่ม market value, unrealized gain/loss และ allocation เมื่อมี latest NAV/price source
- เพิ่มมุมมองตามช่วงเวลา เช่น monthly cashflow, investment activity และ net asset trend
# Folio-Ledger
