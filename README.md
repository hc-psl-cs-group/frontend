# SPARQ frontend

Requires Node.js 24.12+ and a running study backend.

```sh
git clone --branch frontend-suggestion-sarah https://github.com/hc-psl-cs-group/frontend.git
cd frontend
npm install
npm run dev
```

Open [localhost:8081](http://localhost:8081) and log in.

The backend defaults to `http://localhost:8080`. To use another address, add
`VITE_BACKEND_URL=https://your-backend-address` to `.env.local` and restart.
Login and saving answers require that backend.

[Developer notes](DEVELOPMENT.md)
