import 'dotenv/config'
import mongoose from 'mongoose'
import User from '../models/User'
import Equipment from '../models/Equipment'
import InventoryItem from '../models/InventoryItem'
import RepairRequest from '../models/RepairRequest'
import RepairTicket from '../models/RepairTicket'
import Task from '../models/Task'
import Report from '../models/Report'
import AuditLog from '../models/AuditLog'

async function countWithDates(model: any, label: string) {
  const total = await model.countDocuments()
  let firstCreatedAt: Date | null = null
  let lastCreatedAt: Date | null = null

  if (total > 0) {
    const first = await model.find({}).sort({ createdAt: 1 }).limit(1)
    const last = await model.find({}).sort({ createdAt: -1 }).limit(1)
    firstCreatedAt = first[0]?.createdAt || null
    lastCreatedAt = last[0]?.createdAt || null
  }

  return {
    collection: label,
    total,
    firstCreatedAt: firstCreatedAt ? new Date(firstCreatedAt).toISOString() : null,
    lastCreatedAt: lastCreatedAt ? new Date(lastCreatedAt).toISOString() : null
  }
}

async function run() {
  const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/medical-task-management'
  console.log('Connecting to MongoDB:', uri)
  await mongoose.connect(uri)

  try {
    const results = [] as any[]
    results.push(await countWithDates(User, 'users'))
    results.push(await countWithDates(Equipment, 'equipment'))
    results.push(await countWithDates(InventoryItem, 'inventoryItems'))
    results.push(await countWithDates(RepairRequest, 'repairRequests'))
    results.push(await countWithDates(RepairTicket, 'repairTickets'))
    results.push(await countWithDates(Task, 'tasks'))
    results.push(await countWithDates(Report, 'reports'))
    results.push(await countWithDates(AuditLog, 'auditLogs'))

    const summary = results.reduce((acc: any, r: any) => {
      acc[r.collection] = { total: r.total, firstCreatedAt: r.firstCreatedAt, lastCreatedAt: r.lastCreatedAt }
      return acc
    }, {})

    console.log('DB Status Summary:', JSON.stringify(summary, null, 2))
  } catch (err) {
    console.error('dbStatus error:', err)
  } finally {
    await mongoose.disconnect()
  }
}

run().then(() => process.exit(0)).catch(() => process.exit(1))