import express from 'express';
import Razorpay from 'razorpay';
import crypto from 'crypto';
import Order from '../models/Order.js';

const router = express.Router();

// @desc    Get Razorpay Configuration (Public Key and Mode)
// @route   GET /api/payment/config
// @access  Public
router.get('/config', (req, res) => {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  
  res.status(200).json({
    keyId: keyId || '',
    isSimulated: !keyId || !keySecret
  });
});

// Helper to initialize Razorpay instance dynamically
const getRazorpayInstance = () => {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!keyId || !keySecret) {
    return null;
  }

  return new Razorpay({
    key_id: keyId,
    key_secret: keySecret,
  });
};

// @desc    Create Razorpay Order
// @route   POST /api/payment/order
// @access  Public
router.post('/order', async (req, res) => {
  const { amount, customerDetails, orderItems } = req.body;

  try {
    const totalAmount = parseFloat(amount);
    
    // 1. Create a pending order in our database
    const localOrder = new Order({
      customer: customerDetails,
      orderItems: orderItems.map(item => ({
        product: item.id,
        name: item.name,
        qty: item.qty,
        price: item.price
      })),
      totalAmount,
      paymentDetails: {
        status: 'pending'
      }
    });

    const savedOrder = await localOrder.save();

    const razorpay = getRazorpayInstance();

    if (!razorpay) {
      // Razorpay keys are not configured. Operate in Simulated/Demo Mode.
      console.log('Razorpay keys not configured. Creating SIMULATED order.'.yellow.bold);
      
      const simulatedOrderId = `order_sim_${Date.now()}`;
      savedOrder.paymentDetails.razorpayOrderId = simulatedOrderId;
      savedOrder.paymentDetails.isSimulated = true;
      await savedOrder.save();

      return res.status(200).json({
        success: true,
        isSimulated: true,
        orderId: simulatedOrderId,
        amount: totalAmount * 100, // in paisa
        currency: 'INR',
        dbOrderId: savedOrder._id
      });
    }

    // 2. Create order in Razorpay
    const options = {
      amount: Math.round(totalAmount * 100), // Amount in paise
      currency: 'INR',
      receipt: `receipt_order_${savedOrder._id}`,
    };

    const razorpayOrder = await razorpay.orders.create(options);

    // 3. Save Razorpay Order ID to our database order record
    savedOrder.paymentDetails.razorpayOrderId = razorpayOrder.id;
    await savedOrder.save();

    res.status(200).json({
      success: true,
      isSimulated: false,
      orderId: razorpayOrder.id,
      amount: razorpayOrder.amount,
      currency: razorpayOrder.currency,
      dbOrderId: savedOrder._id
    });
  } catch (error) {
    console.error('Error creating payment order:', error);
    res.status(500).json({ message: 'Error initiating payment', error: error.message });
  }
});

// @desc    Verify Razorpay Payment Signature
// @route   POST /api/payment/verify
// @access  Public
router.post('/verify', async (req, res) => {
  const {
    dbOrderId,
    razorpayOrderId,
    razorpayPaymentId,
    razorpaySignature,
    isSimulated
  } = req.body;

  try {
    const order = await Order.findById(dbOrderId);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found in database' });
    }

    if (isSimulated || order.paymentDetails.isSimulated) {
      // Verify simulated payment
      console.log(`Verifying SIMULATED payment for order ${dbOrderId}`.yellow);
      order.paymentDetails.razorpayPaymentId = razorpayPaymentId || `pay_sim_${Date.now()}`;
      order.paymentDetails.razorpaySignature = razorpaySignature || `sig_sim_${Date.now()}`;
      order.paymentDetails.status = 'paid';
      await order.save();

      return res.status(200).json({
        success: true,
        message: 'Simulated payment verified successfully',
        order
      });
    }

    // Verify real signature
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    const body = razorpayOrderId + '|' + razorpayPaymentId;

    const expectedSignature = crypto
      .createHmac('sha256', keySecret)
      .update(body.toString())
      .digest('hex');

    const isSignatureValid = expectedSignature === razorpaySignature;

    if (isSignatureValid) {
      console.log(`Razorpay payment signature verified for order ${dbOrderId}`.green.bold);
      order.paymentDetails.razorpayPaymentId = razorpayPaymentId;
      order.paymentDetails.razorpaySignature = razorpaySignature;
      order.paymentDetails.status = 'paid';
      await order.save();

      res.status(200).json({
        success: true,
        message: 'Payment verified successfully',
        order
      });
    } else {
      console.log(`Razorpay payment verification FAILED for order ${dbOrderId}`.red.bold);
      order.paymentDetails.status = 'failed';
      await order.save();

      res.status(400).json({
        success: false,
        message: 'Invalid payment signature'
      });
    }
  } catch (error) {
    console.error('Error verifying payment:', error);
    res.status(500).json({ message: 'Error verifying payment', error: error.message });
  }
});

export default router;
