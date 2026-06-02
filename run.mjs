#!/usr/bin/env node

import { startPublishServer } from './src/app.ts'

async function main() {
  await startPublishServer()
}

void main()
