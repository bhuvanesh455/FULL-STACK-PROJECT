require("dotenv").config();
const mongoose = require("mongoose");
const Product = require("../model/productSchema");

const products = [
  {
    name: "Auralis Studio Headphones",
    description: "Enjoy clear, balanced sound with comfortable over-ear cushions for long listening sessions. A fold-flat design and detachable cable make these headphones easy to carry.",
    price: 7499,
    stock: 24,
    category: "Audio",
    rating: { average: 4.7, count: 126 },
    image: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=900",
  },
  {
    name: "Echo Mini Bluetooth Speaker",
    description: "A compact speaker delivers room-filling sound for desks, kitchens, and weekend trips. Its water-resistant shell and long-lasting battery are made for everyday use.",
    price: 3299,
    stock: 18,
    category: "Audio",
    rating: { average: 4.5, count: 88 },
    image: "https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=900",
  },
  {
    name: "Arc USB-C Studio Microphone",
    description: "Capture natural voice with a simple plug-and-play USB-C connection. A sturdy desktop stand and onboard mute control make calls and recordings easier.",
    price: 5899,
    stock: 9,
    category: "Audio",
    rating: { average: 4.6, count: 54 },
    image: "https://images.unsplash.com/photo-1590602847861-f357a9332bbc?w=900",
  },
  {
    name: "Pulse Active Smartwatch",
    description: "Track daily movement, workouts, and sleep from a bright, easy-to-read display. The lightweight case and interchangeable strap work from the gym to the office.",
    price: 8999,
    stock: 3,
    category: "Wearables",
    rating: { average: 4.4, count: 203 },
    image: "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=900",
  },
  {
    name: "Stride Fitness Band",
    description: "Keep an eye on activity and heart-rate trends with a comfortable band designed for all-day wear. A clear display and simple controls make the essentials easy to check.",
    price: 2499,
    stock: 31,
    category: "Wearables",
    rating: { average: 4.2, count: 97 },
    image: "https://images.unsplash.com/photo-1557935728-e6d1eaabe558?w=900",
  },
  {
    name: "Terra Everyday Watch",
    description: "A minimal dial and durable metal finish bring a refined look to daily outfits. The adjustable strap offers a comfortable fit for workdays and evenings.",
    price: 6299,
    stock: 14,
    category: "Wearables",
    rating: { average: 4.3, count: 61 },
    image: "https://images.unsplash.com/photo-1524805444758-089113d48a6d?w=900",
  },
  {
    name: "Glow Ambient Desk Lamp",
    description: "Create a comfortable workspace with smooth dimming and a warm, even light. Its compact footprint and clean silhouette suit a bedside table just as well.",
    price: 2799,
    stock: 22,
    category: "Home",
    rating: { average: 4.6, count: 114 },
    image: "https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=900",
  },
  {
    name: "Brew Ceramic Pour-Over Set",
    description: "Make a carefully brewed cup with a ceramic dripper and matching server. The reusable set is easy to clean and brings a calm ritual to your morning routine.",
    price: 1899,
    stock: 16,
    category: "Home",
    rating: { average: 4.8, count: 72 },
    image: "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=900",
  },
  {
    name: "Linen Cloud Throw",
    description: "Add a soft, breathable layer to a sofa or reading chair with a textured cotton-linen weave. Its neutral tone pairs easily with a range of home interiors.",
    price: 3499,
    stock: 0,
    category: "Home",
    rating: { average: 4.5, count: 39 },
    image: "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?w=900",
  },
  {
    name: "Metro Everyday Backpack",
    description: "Organize your commute with a padded laptop sleeve and thoughtfully placed pockets. Water-resistant fabric and comfortable shoulder straps make it dependable on busy days.",
    price: 4599,
    stock: 20,
    category: "Accessories",
    rating: { average: 4.7, count: 142 },
    image: "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=900",
  },
  {
    name: "Orbit 65W USB-C Charger",
    description: "Power a laptop, tablet, or phone from one compact wall charger. Intelligent output adjusts to connected devices, while the foldable plug makes it travel friendly.",
    price: 2199,
    stock: 28,
    category: "Accessories",
    rating: { average: 4.4, count: 184 },
    image: "https://images.unsplash.com/photo-1583394838336-acd977736f90?w=900",
  },
  {
    name: "Weave Recycled Phone Sling",
    description: "Keep your phone and small essentials close with a lightweight adjustable crossbody sling. Recycled woven fabric gives the simple design a durable everyday finish.",
    price: 1599,
    stock: 12,
    category: "Accessories",
    rating: { average: 4.1, count: 48 },
    image: "https://images.unsplash.com/photo-1590874103328-eac38a683ce7?w=900",
  },
];

async function seedProducts() {
  await mongoose.connect(process.env.MONGO_URI || "mongodb://localhost:27017/KEC_demo_project");
  let inserted = 0;
  for (const product of products) {
    const existing = await Product.exists({ name: product.name });
    if (!existing) {
      await Product.create(product);
      inserted += 1;
    }
  }
  console.log(`Seed complete: inserted ${inserted}, skipped ${products.length - inserted}`);
}

seedProducts()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
