# Database Snapshot Before Manual Creation

Captured: 2026-12-03 (before creating any `DEMO` records)
Database: Existing Neon PostgreSQL configured in `.env`

## System Settings
- Company Name: `Serkalem Import and Export`
- Default Locale: `en`
- Default Calendar: `ETHIOPIAN`
- VAT Rate: `15%`

## Warehouses & Vans (2 total)
| Name | Code | Kind | Active |
| --- | --- | --- | --- |
| Central Distribution Warehouse | `WH-MAIN` | `WAREHOUSE` | Yes |
| Van — Sales Representative | `VAN-BSREH2` | `VAN` | Yes |

## Users (10 total)
| Role | Count |
| --- | --- |
| `SYSTEM_ADMIN` | 1 |
| `ADMIN` | 1 |
| `ACCOUNTANT` | 1 |
| `STORE_KEEPER` | 1 |
| `SALES` | 1 |
| `CUSTOMER` | 5 |

## Catalog
- **Categories (5):** Canned Goods & Sauces, Cooking Oils & Fats, Dairy & Beverages, Grains, Rice & Flour, Pasta & Macaroni
- **Products (10 active & published):**
  - Ambo Sparkling Mineral Water 500ml
  - Canned Red Kidney Beans 400g
  - Chef's Choice Palm Cooking Oil 20L
  - Guna Spaghetti 500g
  - Koka Elbow Macaroni 500g
  - Nido Full Cream Milk Powder 2.5kg
  - Refined White Wheat Flour 50kg
  - Royal Basmati Long Grain Rice 25kg
  - Salsa Concentrated Tomato Paste 400g
  - Tena Pure Sunflower Oil 5L

## Inventory, Sales & Purchasing Counts
| Entity | Count |
| --- | --- |
| Stock Batches | 11 |
| Suppliers | 1 (`Ethiopian Grain & Food Trading Enterprise`) |
| Customers | 5 (all `ONLINE` source) |
| Sales Orders (Online) | 18 |
| Sales (Invoices) | 3 |
| Purchase Orders | 6 |
| Goods Receipts (GRNs) | 4 |
| Supplier Invoices | 0 |
| Expenses | 0 |
| Stock Issues (to Van) | 1 |
| Stock Returns (from Van) | 1 |
| Stock Transfers | 0 |
| Stock Counts | 2 |

## HR, Field & Banking
- **Employees:** 4
- **Leave Types (3):** Annual Leave, Sick Leave, Unpaid Leave
- **Territories:** 0
- **Routes:** 0
- **Bank Accounts:** 1 (`Commercial Bank of Ethiopia`)
