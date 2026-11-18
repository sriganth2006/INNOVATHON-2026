/**
 * transactionHelper.js — MongoDB multi-document transaction helper.
 * Executes callback within an isolated session and commits atomically.
 */

'use strict';

const mongoose = require('mongoose');
const AppError = require('./AppError');

/**
 * Execute a series of MongoDB operations inside a multi-document transaction.
 *
 * @param {Function} callback - async (session) => Promise<any>
 * @returns {Promise<any>} Result returned by callback
 */
async function runInTransaction(callback) {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await callback(session);
    });
    return result;
  } catch (err) {
    // Translate duplicate key errors into 409
    if (err.code === 11000) {
      if (err.keyPattern?.teamNameNormalized) {
        throw new AppError('A team with this name already exists. Please choose a different name.', 409);
      }
      if (err.keyPattern?.members || err.keyPattern?.leader) {
        throw new AppError('Student is already a member or leader of another team.', 409);
      }
      if (err.keyPattern?.inviteCode) {
        throw new AppError('Invite code collision. Please try again.', 409);
      }
      if (err.keyPattern?.team && err.keyPattern?.student) {
        throw new AppError('A pending join request for this team already exists.', 409);
      }
      throw new AppError('A database uniqueness constraint was violated.', 409);
    }
    throw err;
  } finally {
    await session.endSession();
  }
}

module.exports = {
  runInTransaction,
};
