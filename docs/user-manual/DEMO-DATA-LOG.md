# Demo Data Log

Every `DEMO`-prefixed record created during manual generation is recorded here for cleanup at the end.

| # | Type | Name / Identifier | Warehouse / Scope | Created In Phase | Used In Chapters | Status |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Warehouse | `DEMO Warehouse` (`WHDRK36FSH`, id: `cmx7lrfid0000agtadhca4oyq`) | Global | Phase 2 | Ch 4, Ch 6 (Transfers) | Active |
| 2 | Staff / User | `DEMO Staff 1` (`demo.staff1@demo.local`, role: `SALES`, id: `cmx7lyhsr0003agtah6ylwszv`) + auto-created `VAN` warehouse | `WH-MAIN` | Phase 2 | Ch 4, Ch 11 (Staff/Payroll) | Active |
| 3 | Category | `DEMO Category` | Global | Phase 3 | Ch 5 | Active |
| 4 | Product | `DEMO Olive Oil 5L` (Base Unit: `Bottle`, Price: `1200 ETB`, id: `cmx7mi5c90009agtachnkewvp`) | Global (Published) | Phase 3 | Ch 5, Ch 6, Ch 7, Ch 8, Ch 9 | Active |
| 5 | Stock Batch (Opening) | `BATCH-ZRAJ-A6DL` (`DEMO Olive Oil 5L`, 50 Bottles, 850 ETB/Bottle, Exp: 15 Hidar 2020) | `WH-MAIN` | Phase 4 | Ch 6, Ch 7, Ch 8, Ch 9 | Active |
| 6 | Stock Adjustment | `+5` Bottles (`BATCH-ZRAJ-A6DL`, `DEMO count surplus`) | `WH-MAIN` | Phase 4 | Ch 6 | Recorded |
| 7 | Stock Write-Off | `-2` Bottles (`BATCH-ZRAJ-A6DL`, `DEMO broken bottle`) | `WH-MAIN` | Phase 4 | Ch 6 | Recorded |
| 8 | Stock Transfer | `TRF-WH-MAIN-2026-000001` (`DEMO Olive Oil 5L`, `WH-MAIN` → `DEMO Warehouse`, id: `cmx7mxgvy000fagtah2agwigz`) | `WH-MAIN` → `DEMO Warehouse` | Phase 4 | Ch 6 | In Transit |
| 9 | Supplier | `DEMO Supplier` (`supplier@demo.local`, TIN: `0000000003`, id: `cmx8kkrgg0000cktabuaiqlmk`) | Global | Phase 5 | Ch 7 | Active |
| 10 | Purchase Order | `PO-WH-MAIN-2026-000003` (`DEMO Supplier`, 20 Bottles `DEMO Olive Oil 5L` @ 800 ETB, id: `cmx8kmlth0002ckta36nh7mbt`) | `WH-MAIN` | Phase 5 | Ch 7 | Received |
| 11 | Goods Receipt (GRN) | GRN against `PO-WH-MAIN-2026-000003` (20 Bottles, id: `cmx8ktu780005cktan4ic99zx`) | `WH-MAIN` | Phase 5 | Ch 7 | Completed |
| 12 | Supplier Invoice | `SUP-INV-DCK2-8DKG` (`DEMO Supplier`, `16,000 ETB`) | `WH-MAIN` | Phase 5 | Ch 7 | Recorded |
| 13 | Online Customer | `DEMO Online Customer` (`demo.customer@demo.local`, `CUS-WH-MAIN-2026-000001`) | Online Store | Phase 6 | Ch 8 | Active |
| 14 | Online Sales Order | `SO-WH-MAIN-2026-000004` (`1 × DEMO Olive Oil 5L`, `1,380.00 ETB` COD, id: `cmx8lkd8r000gcktayrap9utp`) | `WH-MAIN` | Phase 6 | Ch 8 | Dispatched / Confirmed |
| 15 | Stock Request | `DEMO stock request` (`5 × DEMO Olive Oil 5L`) | `VAN-BSREH2` | Phase 7 | Ch 9 | Submitted |
| 16 | Stock Issue | `ISS-WH-MAIN-2026-000002` (`1 × DEMO Olive Oil 5L`, id: `cmx8mfwqs000kckta3jz54gco`) | `WH-MAIN` → `VAN-BSREH2` | Phase 7 | Ch 9 | Received |
| 17 | Field Customer | `DEMO Field Customer` (`+251911000005`) | Field (`Kebede Sales`) | Phase 7 | Ch 9 | Active |
| 18 | Van Sale | Cash sale of `1 × DEMO Olive Oil 5L` to `DEMO Field Customer` | `VAN-BSREH2` | Phase 7 | Ch 9 | Completed |
| 19 | Operating Expense | `DEMO Office Supplies` (`100.00 ETB`, ref: `DEMO-EXP-01`, Bank Charges) | `WH-MAIN` | Phase 8 | Ch 10 | Recorded |
