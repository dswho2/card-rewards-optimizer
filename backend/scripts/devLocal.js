// Run the API with an in-memory database: `npm run dev:local`. Data is lost on exit.
const { setup } = require('../test/support/localDb');

const PORT = process.env.PORT || 4000;

setup().then(() => {
  require('../index').listen(PORT, () => {
    console.log(`Local API (in-memory database) at http://localhost:${PORT}`);
  });
});
