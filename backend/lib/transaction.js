const pool = require('./db');

/**
 * Run statements in one transaction. They must share a single client:
 * pool.query('BEGIN') can send each statement to a different connection.
 */
module.exports = async function withTransaction(work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
};
