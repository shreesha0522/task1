//create document
db.task.insertOne({
    //insert user
  users: [
    {
      "_id": 1,
      "name": "Alice",
      "email": "alice@mail.com",
      "address": { "city": "Kathmandu", "zip": "44600" },
      "roles": ["customer"],
      "status": "active"
    },
    {
      "_id": 2,
      "name": "Bob",
      "email": "bob@mail.com",
      "address": { "city": "Lalitpur", "zip": "44700" },
      "roles": ["seller", "customer"],
      "status": "inactive"
    },
    {
      "_id": 3,
      "name": "Charlie",
      "email": "charlie@mail.com",
      "address": { "city": "Bhaktapur", "zip": "44800" },
      "roles": ["customer"],
      "status": "active"
    }
  ],
  //insert product
  products: [
    { "_id": 101, "name": "Laptop", "brand": "Dell", "price": 900, "category": "electronics", "stock": 10 },
    { "_id": 102, "name": "Phone", "brand": "Samsung", "price": 700, "category": "electronics", "stock": 20 },
    { "_id": 103, "name": "Shoes", "brand": "Nike", "price": 120, "category": "fashion", "stock": 50 }
  ],
  //insert order
  orders: [
    {
      "_id": 1001,
      "userId": 1,
      "orderDate": "2025-01-10",
      "items": [
        { "productId": 101, "qty": 1 },
        { "productId": 102, "qty": 2 }
      ],
      "payment": { "method": "card", "status": "paid" }
    },
    {
      "_id": 1002,
      "userId": 2,
      "orderDate": "2025-01-15",
      "items": [{ "productId": 103, "qty": 3 }],
      "payment": { "method": "cash", "status": "pending" }
    },
    {
      "_id": 1003,
      "userId": 3,
      "orderDate": "2025-02-01",
      "items": [{ "productId": 102, "qty": 1 }],
      "payment": { "method": "card", "status": "paid" }
    }
  ]
});

// 1. Find all active users
db.users.find(
  { status: "active" }
);

    // 2. Find users from Kathmandu OR Lalitpur
db.users.find(
  { "address.city": { $in: ["Kathmandu", "Lalitpur"] } }
);

// 3. Find users who have the role "seller"
db.users.find(
  { roles: "seller" }  // matches if "seller" is present in the array
);

// 4. Return only name & email of all users, hide _id
db.users.find(
  {},
  { _id: 0, name: 1, email: 1 }
);

// 5. Find products priced between 100 and 800
db.products.find(
  { price: { $gte: 100, $lte: 800 } }
);

// 6. Find products with category "electronics"
db.products.find(
  { category: "electronics" }
);

// 7. Find products whose stock is ≥ 20
db.products.find(
  { stock: { $gte: 20 } }
);

// 8. Find orders with payment status = "paid"
db.orders.find(
  { "payment.status": "paid" }
);

// 9. Find all orders that include Samsung products
db.orders.find(
  { "items.productId": { $in: db.products.find({ brand: "Samsung" }).map(p => p._id) } }
);

// Section B

db.orders.aggregate([
  // Step 1:
  {
    $lookup: {
      from: "users",
      localField: "userId",
      foreignField: "_id",
      as: "user"
    }
  },
  { $unwind: "$user" }, 

  // Step 2:
  { $unwind: "$items" },

  // Step 3: 
  {
    $lookup: {
      from: "products",
      localField: "items.productId",
      foreignField: "_id",
      as: "product"
    }
  },
  { $unwind: "$product" }, 

  // Step 4:
  {
    $addFields: {
      itemTotal: { $multiply: ["$items.qty", "$product.price"] },
      highValueItem: {
        $cond: [{ $gt: [{ $multiply: ["$items.qty", "$product.price"] }, 500] }, true, false]
      }
    }
  },

  // Step 5: 
 
  {
    $group: {
      _id: "$_id",                  // Group by order ID
      user: { $first: "$user" },    // Keep user info
      orderDate: { $first: "$orderDate" },
      payment: { $first: "$payment" },
      items: { $push: "$items" },    // Reconstruct items array
      products: { $push: "$product" }, // Reconstruct products array
      totalAmount: { $sum: "$itemTotal" }, // Total price per order
      highValue: { $max: "$highValueItem" } // True if any item is high value
    }
  },

  // Step 6: 
  {
    $addFields: {
      paymentMethodType: {
        $cond: [{ $eq: ["$payment.method", "card"] }, "card payment", "other payment"]
      }
    }
  },

  // Step 7:
  { $sort: { totalAmount: -1 } }

]);

//Exercise B1 — FULL ORDER REPORT

db.orders.aggregate([
  // Step 1: Join users
  {
    $lookup: {
      from: "users",
      localField: "userId",
      foreignField: "_id",
      as: "user"
    }
  },
  { $unwind: "$user" }, 

  // Step 2: join each product
  { $unwind: "$items" },

  // Step 3: $unwind items
  {
    $lookup: {
      from: "products",
      localField: "items.productId",
      foreignField: "_id",
      as: "product"
    }
  },
  { $unwind: "$product" }, 

  // Step 4: calculate line total
  {
    $addFields: {
      "items.name": "$product.name",
      "items.brand": "$product.brand",
      "items.price": "$product.price",
      "items.lineTotal": { $multiply: ["$items.qty", "$product.price"] }
    }
  },

  // Step 5: rebuild items
  {
    $group: {
      _id: "$_id", // orderId
      customerName: { $first: "$user.name" },
      orderDate: { $first: "$orderDate" },
      paymentMethod: { $first: "$payment.method" },
      paymentStatus: { $first: "$payment.status" },
      items: { $push: "$items" },
      orderTotal: { $sum: "$items.lineTotal" }
    }
  },

  // Step 6: final formatting
  {
    $project: {
      _id: 0,
      orderId: "$_id",
      customerName: 1,
      orderDate: 1,
      paymentMethod: 1,
      paymentStatus: 1,
      items: 1,
      orderTotal: 1
    }
  }
]);


//Exercise B2 — DAILY SALES SUMMARY

db.orders.aggregate([
  // Step 1: Unwind items
  { $unwind: "$items" },

  // Step 2:Lookup product price
  {
    $lookup: {
      from: "products",
      localField: "items.productId",
      foreignField: "_id",
      as: "product"
    }
  },
  { $unwind: "$product" }, // Flatten the product array

  // Step 3: Multiply qty × price
  {
    $addFields: {
      lineTotal: { $multiply: ["$items.qty", "$product.price"] }
    }
  },

  // Step 4: Group by orderDate
  {
    $group: {
      _id: "$orderDate",           // Group by date
      totalSales: { $sum: "$lineTotal" },   // Sum of all items
      totalOrders: { $addToSet: "$_id" }    // Collect unique order IDs
    }
  },

  // Step 5: Calculate total orders and total sales
  {
    $addFields: {
      totalOrders: { $size: "$totalOrders" } // Number of orders for the day
    }
  },

  // Step 6: Project final output format
  {
    $project: {
      _id: 0,
      date: "$_id",
      totalSales: 1,
      totalOrders: 1
    }
  },
  { $sort: { date: 1 } }
]);

//Exercise B3
db.orders.aggregate([
  // Step 1: Join users
  {
    $lookup: {
      from: "users",
      localField: "userId",
      foreignField: "_id",
      as: "user"
    }
  },
  { $unwind: "$user" }, // Flatten the user array

  // Step 2: Unwind items
  { $unwind: "$items" },

  // Step 3: Lookup products
  {
    $lookup: {
      from: "products",
      localField: "items.productId",
      foreignField: "_id",
      as: "product"
    }
  },
  { $unwind: "$product" }, // Flatten product array

  // Step 4: Compute totals
  {
    $addFields: {
      lineTotal: { $multiply: ["$items.qty", "$product.price"] }
    }
  },

  // Step 5: Group by user
  {
    $group: {
      _id: "$user._id",
      name: { $first: "$user.name" },
      totalSpent: { $sum: "$lineTotal" }
    }
  },

  // Step 6: Sort by totalSpent desc
  { $sort: { totalSpent: -1 } },

  // Step 7: Final projection
  {
    $project: {
      _id: 0,
      name: 1,
      totalSpent: 1
    }
  }
]);

//Exercise B4 — OUT OF STOCK PREVIEW
db.orders.aggregate([
  // Step 1: Unwind orders.items
  { $unwind: "$items" },

  // Step 2: Group by productId to calculate total quantity ordered
  {
    $group: {
      _id: "$items.productId",
      orderedQty: { $sum: "$items.qty" }
    }
  },

  // Step 3: Lookup products collection to get product details
  {
    $lookup: {
      from: "products",
      localField: "_id",
      foreignField: "_id",
      as: "product"
    }
  },
  { $unwind: "$product" }, // Flatten product array

  // Step 4: Compare orderedQty vs stock using $expr
  {
    $addFields: {
      stockThreshold: { $multiply: ["$product.stock", 0.5] } // 50% of stock
    }
  },

  // Step 5: Filter products where total ordered quantity > 50% of stock
  {
    $match: {
      $expr: { $gt: ["$orderedQty", "$stockThreshold"] }
    }
  },

  // Step 6: Project final output
  {
    $project: {
      _id: 0,
      productId: "$_id",
      name: "$product.name",
      brand: "$product.brand",
      stock: "$product.stock",
      orderedQty: 1
    }
  }
]);


// Exercise C1 — Update a nested field
// Update Bob’s status to "active".
db.users.updateOne(
  { name: "Bob" },
  { $set: { status: "active" } }
);

// Exercise C2 — Add a new role to Alice
// Push "premium" into roles array.
db.users.updateOne(
  { name: "Alice" },
  { $push: { roles: "premium" } }
);

// Exercise C3 — Remove a role from Bob
// Pull "customer" from Bob’s roles.
db.users.updateOne(
  { name: "Bob" },
  { $pull: { roles: "customer" } }
);

// Exercise C4 — Update an item inside order (embedded array)
// Increase qty of productId 102 in order 1001 from 2 → 5.
db.orders.updateOne(
  { _id: 1001 },
  { $set: { "items.$[elem].qty": 5 } },
  { arrayFilters: [ { "elem.productId": 102 } ] }
);

// Exercise C5 — Add a new item to order
// Add { "productId": 103, "qty": 1 } to order 1001 items array.
db.orders.updateOne(
  { _id: 1001 },
  { $push: { items: { productId: 103, qty: 1 } } }
);

// Exercise C6 — Remove all items with qty < 2
// Use $pull.
db.orders.updateMany(
  {},
  { $pull: { items: { qty: { $lt: 2 } } } }
);

// Exercise C7 — Update nested payment status
// Set "payment.status": "paid" for order 1002.
db.orders.updateOne(
  { _id: 1002 },
  { $set: { "payment.status": "paid" } }
);

// Exercise C8 — Increase stock in products
// Increase stock of ALL products under category "electronics" by 10.
db.products.updateMany(
  { category: "electronics" },
  { $inc: { stock: 10 } }
);

// Exercise C9 — Set price for all Nike brand products to 100
// Use match.
db.products.updateMany(
  { brand: "Nike" },
  { $set: { price: 100 } }
);