import express from 'express'
import { api } from './api.ts'

const app = express()
app.disable('x-powered-by')
app.use('/api', api(process.env))
app.use(express.static('dist'))
app.get('/{*path}', (_req, res) => res.sendFile('index.html', { root: 'dist' }))
app.listen(Number(process.env.PORT ?? 4173), process.env.HOST ?? '127.0.0.1')
