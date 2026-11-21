export type User = {id:string;username:string;displayName:string;businessId:string;role:"ADMIN"|"CASHIER";active?:boolean};
export type Session = {token:string;user:User;business:{id:string;name:string;currency:"ZAR"}};
export type Product = {id:string;name:string;sku:string|null;category:string|null;priceCents:number;costCents:number;stockQty:number;trackInventory:boolean;reorderLevel:number;active:boolean};
export type Customer = {id:string;name:string;phone:string|null;balanceCents:number;active:boolean};
export type LedgerEntry = {id:string;type:"CHARGE"|"PAYMENT"|"REVERSAL";amountCents:number;note:string|null;createdAt:string;saleId?:string|null};
export type CustomerDetail = {customer:Customer;entries:LedgerEntry[]};
export type CartItem = {product:Product;quantity:number};
export type Sale = {id:string;receiptNumber:string;totalCents:number;paymentMethod:"CASH"|"CREDIT";createdAt:string;status?:"completed"|"voided";voidReason?:string|null;customerName?:string|null};
export type DailyReport = {date:string;cashCount:number;creditCount:number;cashCents:number;creditCents:number;totalCents:number;outstandingCents:number;activeProducts:number};

export type StockMovement={id:string;type:"OPENING"|"ADJUSTMENT"|"SALE"|"RESTOCK";beforeQty:number;deltaQty:number;afterQty:number;createdAt:string;saleId?:string|null};
