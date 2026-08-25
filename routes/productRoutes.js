import express from 'express';
import Product from '../models/Product.js';

const router = express.Router();

// @desc    Get all products
// @route   GET /api/products
// @access  Public
router.get('/', async (req, res) => {
  try {
    const category = req.query.category;
    const filter = category ? { categoryId: category } : {};
    const products = await Product.find(filter);
    
    // Add virtual 'id' mapping for safety in response
    const formattedProducts = products.map(p => {
      const obj = p.toObject();
      obj.id = p._id;
      return obj;
    });
    
    res.json(formattedProducts);
  } catch (error) {
    res.status(500).json({ message: 'Error retrieving products', error: error.message });
  }
});

// @desc    Get product by ID
// @route   GET /api/products/:id
// @access  Public
router.get('/:id', async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (product) {
      const obj = product.toObject();
      obj.id = product._id;
      res.json(obj);
    } else {
      res.status(404).json({ message: 'Product not found' });
    }
  } catch (error) {
    res.status(500).json({ message: 'Error retrieving product', error: error.message });
  }
});

// @desc    Create a product
// @route   POST /api/products
// @access  Public (Admin)
router.post('/', async (req, res) => {
  try {
    const { id, name, categoryId, categoryName, unit, price, stock, soldOut, offer, image } = req.body;

    const product = new Product({
      _id: id || `custom-${Date.now()}`,
      name,
      description: `Pure and authentic ${name} prepared traditionally.`,
      price: price || 0,
      originalPrice: price || 0,
      discount: 0,
      image,
      categoryId,
      categoryName,
      unit: unit || '1 Nos',
      stock: stock !== undefined ? stock : 50,
      soldOut: soldOut !== undefined ? soldOut : false,
      offer: offer !== undefined ? offer : false,
      rating: 5,
      reviewsCount: 0,
      inStock: stock > 0,
      specifications: {}
    });

    const createdProduct = await product.save();
    const obj = createdProduct.toObject();
    obj.id = createdProduct._id;
    res.status(201).json(obj);
  } catch (error) {
    res.status(400).json({ message: 'Invalid product data', error: error.message });
  }
});

// @desc    Update a product
// @route   PUT /api/products/:id
// @access  Public (Admin)
router.put('/:id', async (req, res) => {
  try {
    const { name, categoryId, categoryName, unit, price, stock, soldOut, offer, image } = req.body;

    const product = await Product.findById(req.params.id);

    if (product) {
      if (name !== undefined) product.name = name;
      if (categoryId !== undefined) product.categoryId = categoryId;
      if (categoryName !== undefined) product.categoryName = categoryName;
      if (unit !== undefined) product.unit = unit;
      if (price !== undefined) {
        product.price = price;
        product.originalPrice = price; // sync originalPrice
      }
      if (stock !== undefined) product.stock = stock;
      if (soldOut !== undefined) product.soldOut = soldOut;
      if (offer !== undefined) product.offer = offer;
      if (image !== undefined) product.image = image;

      const updatedProduct = await product.save();
      const obj = updatedProduct.toObject();
      obj.id = updatedProduct._id;
      res.json(obj);
    } else {
      res.status(404).json({ message: 'Product not found' });
    }
  } catch (error) {
    res.status(400).json({ message: 'Invalid product data', error: error.message });
  }
});

// @desc    Delete a product
// @route   DELETE /api/products/:id
// @access  Public (Admin)
router.delete('/:id', async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);

    if (product) {
      await Product.deleteOne({ _id: product._id });
      res.json({ message: 'Product removed' });
    } else {
      res.status(404).json({ message: 'Product not found' });
    }
  } catch (error) {
    res.status(500).json({ message: 'Error deleting product', error: error.message });
  }
});

export default router;
