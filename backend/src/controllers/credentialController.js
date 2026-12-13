import {
  createUserCredential,
  deleteUserCredential,
  listUserCredentials
} from '../services/credentialService.js';

export const getCredentials = async (req, res, next) => {
  try {
    const { provider, page, limit } = req.query;
    const result = await listUserCredentials({
      ownerId: req.user._id,
      provider,
      page,
      limit
    });
    return res.status(200).json(result);
  } catch (error) {
    return next(error);
  }
};

export const createCredential = async (req, res, next) => {
  try {
    const { name, provider, data } = req.body || {};
    const credential = await createUserCredential({
      ownerId: req.user._id,
      name,
      provider,
      data
    });
    return res.status(201).json({
      message: 'Credential stored securely',
      credential
    });
  } catch (error) {
    return next(error);
  }
};

export const removeCredential = async (req, res, next) => {
  try {
    await deleteUserCredential({
      ownerId: req.user._id,
      credentialId: req.params.id
    });
    return res.status(200).json({
      message: 'Credential deleted successfully'
    });
  } catch (error) {
    return next(error);
  }
};
