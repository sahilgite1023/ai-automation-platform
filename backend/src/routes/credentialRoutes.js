import express from 'express';
import {
  createCredential,
  getCredentials,
  removeCredential
} from '../controllers/credentialController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/', protect, getCredentials);
router.post('/', protect, createCredential);
router.delete('/:id', protect, removeCredential);

export default router;
