import express from 'express';
import Order from '../models/Order.js';

const router = express.Router();

// @desc    Get all orders
// @route   GET /api/orders
// @access  Public (Admin)
router.get('/', async (req, res) => {
  try {
    const orders = await Order.find({}).sort({ createdAt: -1 });
    res.json(orders);
  } catch (error) {
    res.status(500).json({ message: 'Error retrieving orders', error: error.message });
  }
});

// @desc    Update order status to delivered
// @route   PUT /api/orders/:id/deliver
// @access  Public (Admin)
router.put('/:id/deliver', async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);

    if (order) {
      order.isDelivered = true;
      order.deliveredAt = Date.now();
      order.deliveryStatus = 'Delivered';

      const updatedOrder = await order.save();
      res.json(updatedOrder);
    } else {
      res.status(404).json({ message: 'Order not found' });
    }
  } catch (error) {
    res.status(500).json({ message: 'Error updating delivery status', error: error.message });
  }
});

// @desc    Update order status (Pending, Shipped, Delivered)
// @route   PUT /api/orders/:id/status
// @access  Public (Admin)
router.put('/:id/status', async (req, res) => {
  const { status } = req.body;
  
  if (!['Pending', 'Shipped', 'Delivered'].includes(status)) {
    return res.status(400).json({ message: 'Invalid delivery status value' });
  }

  try {
    const order = await Order.findById(req.params.id);

    if (order) {
      order.deliveryStatus = status;
      if (status === 'Delivered') {
        order.isDelivered = true;
        order.deliveredAt = Date.now();
      } else {
        order.isDelivered = false;
        order.deliveredAt = undefined;
      }

      const updatedOrder = await order.save();
      res.json(updatedOrder);
    } else {
      res.status(404).json({ message: 'Order not found' });
    }
  } catch (error) {
    res.status(500).json({ message: 'Error updating order status', error: error.message });
  }
});

export default router;
