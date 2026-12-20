import type { Language } from '../types';

export interface Translations {
  searchPlaceholder: string;
  vegOnly: string;
  inspectAndAdd: string;
  addToCart: string;
  placeOrder: string;
  callWaiter: string;
  orderReady: string;
  collectAtCounter: string;
  pickedUp: string;
  snooze: string;
  liveOrders: string;
  dailySales: string;
  startPrep: string;
  markCompleted: string;
  payNow: string;
  tableRequests: string;
  pairUpsells: string;
  dineIn: string;
  takeaway: string;
  reserveTable: string;
  splitBill: string;
  reorderLast: string;
  readyForBill: string;
  stillDining: string;
}

const DICT: Record<Language, Translations> = {
  en: {
    searchPlaceholder: 'Search burgers, biryani, momos, shakes...',
    vegOnly: 'Veg Only',
    inspectAndAdd: 'Inspect & Add',
    addToCart: 'Add to Cart',
    placeOrder: 'Place Order',
    callWaiter: 'Call Waiter',
    orderReady: 'Order Ready!',
    collectAtCounter: 'Collect at Counter',
    pickedUp: 'Got It / Picked Up',
    snooze: 'Snooze',
    liveOrders: 'Live Orders',
    dailySales: 'Daily Sales',
    startPrep: 'Start (In Process)',
    markCompleted: 'Mark Completed (Buzz)',
    payNow: 'Pay Now',
    tableRequests: 'Table Requests',
    pairUpsells: 'Complete Your Meal',
    dineIn: 'Dine-In',
    takeaway: 'Takeaway',
    reserveTable: 'Reserve',
    splitBill: 'Split Bill',
    reorderLast: 'Reorder Last Visit',
    readyForBill: 'Done Eating? Send Final Bill to Cashier',
    stillDining: 'Bill stays with you until you finish eating',
  },
  hi: {
    searchPlaceholder: 'बर्गर, बिरयानी, मोमोज़, शेक खोजें...',
    vegOnly: 'केवल शाकाहारी',
    inspectAndAdd: '3D देखें और जोड़ें',
    addToCart: 'कार्ट में जोड़ें',
    placeOrder: 'ऑर्डर दें',
    callWaiter: 'वेटर बुलाएँ',
    orderReady: 'ऑर्डर तैयार है!',
    collectAtCounter: 'काउंटर से लें',
    pickedUp: 'मिल गया',
    snooze: 'स्नूज़',
    liveOrders: 'लाइव ऑर्डर',
    dailySales: 'दैनिक बिक्री',
    startPrep: 'शुरू करें',
    markCompleted: 'तैयार (बज़ करें)',
    payNow: 'बिल भरें',
    tableRequests: 'टेबल अनुरोध',
    pairUpsells: 'साथ में जोड़ें',
    dineIn: 'डाइन-इन',
    takeaway: 'पैक / टेकअवे',
    reserveTable: 'बुक करें',
    splitBill: 'बिल बाँटें',
    reorderLast: 'पिछला ऑर्डर दोहराएँ',
    readyForBill: 'खाना हो गया? कैशियर को बिल भेजें',
    stillDining: 'खाना खत्म होने पर ही बिल कैशियर के पास जाएगा',
  },
  hinglish: {
    searchPlaceholder: 'Burger, biryani, momos, shake search karo...',
    vegOnly: 'Sirf Veg',
    inspectAndAdd: '3D Dekho & Add',
    addToCart: 'Cart mein Add',
    placeOrder: 'Order Place Karo',
    callWaiter: 'Waiter Bulao',
    orderReady: 'Order Ready Hai!',
    collectAtCounter: 'Counter se lo',
    pickedUp: 'Mil Gaya!',
    snooze: 'Snooze',
    liveOrders: 'Live Orders',
    dailySales: 'Aaj ki Sales',
    startPrep: 'Start Prep',
    markCompleted: 'Ready (Buzz Bhejo)',
    payNow: 'Pay Now',
    tableRequests: 'Table Requests',
    pairUpsells: 'Iske Saath Try Karo',
    dineIn: 'Dine-In',
    takeaway: 'Takeaway',
    reserveTable: 'Table Book',
    splitBill: 'Bill Split',
    reorderLast: 'Last Order Repeat',
    readyForBill: 'Khaana Ho Gaya? Final Bill Cashier ko Bhejo',
    stillDining: 'Jab ready ho tabhi bill Cashier ke paas jayega',
  },
};

export function getT(lang: Language): Translations {
  return DICT[lang] ?? DICT.en;
}
