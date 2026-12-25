// Invented companies and products for the local demo. Nothing here describes a real business.
const MAKERS = [
  { name: "Anvaya Components", details: "Unit 14, Chakan, Pune. ISO 9001:2015", place: [73.863, 18.7606] },
  { name: "Coonoor Leaf Works", details: "Estate factory, Coonoor", place: [76.7959, 11.353] },
  { name: "Sahyadri Circuits", details: "Ambad, Nashik", place: [73.745, 19.95] },
];
const THIRD_PARTIES = [[77.5946, 12.9716], [78.4867, 17.385]];
const DELIVERY_HUBS = [[72.8777, 19.076], [77.1025, 28.7041]];

// maker, name, code, price, category, step reached (0 to 8), days since that step, third party, hub, customer
const PRODUCTS = [
  [0, "Deep groove bearing 6204-2RS", 6204, 340, "Industrial", 8, 2.1, 0, 0, 0],
  [0, "Gear coupling GC-40", 4010, 5200, "Industrial", 5, 1.1, 0, 0, 0],
  [0, "Hydraulic seal kit HS-22", 2207, 1250, "Industrial", 0, 0.4, 0, 0, 0],
  [0, "Drive shaft DS-12", 1212, 9800, "Industrial", 1, 4.6, 0, 0, 0],
  [0, "Spindle housing SH-7", 7007, 14600, "Industrial", 1, 0.9, 1, 0, 0],
  [0, "Roller chain 12B-1", 1201, 1880, "Industrial", 8, 5.3, 1, 0, 1],
  [0, "Flange coupling FC-60", 6010, 3150, "Industrial", 3, 5.2, 0, 0, 0],
  [0, "Linear guide rail LR-20", 2020, 7400, "Industrial", 2, 1.3, 0, 0, 0],
  [0, "Bevel gear set BG-3", 3003, 6900, "Industrial", 7, 0.6, 0, 0, 0],
  [0, "Tapered bearing 30205", 30205, 560, "Industrial", 1, 2.2, 0, 0, 0],
  [2, "Servo motor 750 W", 7500, 18600, "Electronics", 4, 3.8, 0, 0, 0],
  [2, "LED driver 40 W", 4001, 920, "Electronics", 8, 1.2, 1, 1, 1],
  [2, "Motor controller MC-24", 2401, 8350, "Electronics", 6, 0.5, 0, 0, 1],
  [2, "Power supply 24 V 10 A", 2410, 4100, "Electronics", 0, 1.8, 0, 0, 0],
  [2, "Proximity sensor M18", 1801, 1450, "Electronics", 8, 7.4, 0, 0, 0],
  [2, "Relay board 8 channel", 8008, 1120, "Electronics", 3, 1.7, 1, 0, 0],
  [2, "Temperature logger TL-2", 2002, 2650, "Electronics", 2, 4.1, 1, 0, 0],
  [2, "Line filter LF-16", 1600, 1380, "Electronics", 5, 0.8, 1, 0, 0],
  [2, "Panel meter PM-96", 9600, 3480, "Electronics", 8, 3.3, 1, 1, 0],
  [1, "Orthodox tea, 25 kg chest", 2501, 8900, "Food", 8, 0.3, 0, 0, 0],
  [1, "Green coffee, 60 kg bag", 6001, 21400, "Food", 2, 0.7, 0, 0, 0],
  [1, "Black pepper, 50 kg bag", 5001, 34500, "Food", 3, 0.9, 0, 0, 0],
  [1, "Cardamom, 10 kg carton", 1001, 24800, "Food", 7, 1.9, 1, 1, 1],
  [1, "Nilgiri green tea, 20 kg", 2010, 11600, "Food", 0, 3.6, 0, 0, 0],
  [1, "Clove buds, 25 kg bag", 2502, 22900, "Food", 4, 0.6, 1, 0, 1],
  [1, "Coffee parchment, 45 kg", 4501, 13200, "Food", 8, 8.0, 0, 0, 1],
  [1, "White tea, 5 kg tin", 501, 9700, "Food", 6, 1.4, 0, 0, 0],
  [1, "Nutmeg, 20 kg carton", 2011, 18300, "Food", 0, 0.2, 0, 0, 0],
];

module.exports = { MAKERS, THIRD_PARTIES, DELIVERY_HUBS, PRODUCTS };
