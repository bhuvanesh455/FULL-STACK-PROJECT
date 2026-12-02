
var arr = [45, 15, 12, 48, 78, 74, 69, 35, 53, 65];

console.log(arr);

// map()
arr.map((ele) => {
    console.log(ele);
});

// slice()
var data = arr.slice(0, 6);
console.log(data);

// filter() - Odd numbers
var filterData = arr.filter((ele) => {
    return ele % 2 != 0;
});

console.log(filterData);

// filter() - Even numbers
var evenData = arr.filter((ele) => {
    return ele % 2 == 0;
});

console.log(evenData);
const fetchData = async () => {
    try {
        const response = await fetch('https://dummyjson.com/products?limit=10');

        const result = await response.json();

        return result.products;

    } catch (error) {
        console.log("Error fetching products:", error);
        return [];
    }
};

// Get product data
const getData = async () => {
    const products = await fetchData();

    products.map((ele) => {
        console.log({
            title: ele.title,
            price: ele.price
        });
    });
};

// Home route
app.get('/', (req, res) => {
    res.send("Welcome to Product API");
});

// Products API route
app.get('/products', async (req, res) => {
    const products = await fetchData();

    const productData = products.map((ele) => {
        return {
            title: ele.title,
            price: ele.price
        };
    });

    res.json(productData);
});
getData();