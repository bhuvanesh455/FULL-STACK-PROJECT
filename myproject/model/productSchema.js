
const mongoose = require("mongoose");

const productSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true
    },
    description: {
        type: String,
        required: true
    },
    price: {
        type: Number,
        required: true,
        min: 0
    },
 
    stock: {
        type: Number,
        default: 0,
        min: 0
    },
    image: {
        type: String,
        default: ""
    },
    category: {
        type: String,
        default: "General",
        trim: true,
        index: true
    },
    rating: {
        average: { type: Number, default: 0, min: 0, max: 5 },
        count: { type: Number, default: 0, min: 0 }
    },
    isAvailable: {
        type: Boolean,
        default: true
    },
    lowStockThreshold: {
        type: Number,
        default: 5,
        min: 0
    }
}, { timestamps: true });

module.exports = mongoose.model("Product", productSchema);
