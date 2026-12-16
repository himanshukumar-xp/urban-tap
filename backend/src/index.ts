import dotenv from "dotenv";

dotenv.config();

import app from "./app";

const port = Number(process.env.PORT) || 4000;

if (require.main === module) {
  app.listen(port, "0.0.0.0", () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

export default app;
