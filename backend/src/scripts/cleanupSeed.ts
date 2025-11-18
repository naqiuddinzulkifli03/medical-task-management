import 'dotenv/config'
import mongoose from 'mongoose'
import Equipment from '../models/Equipment'
import RepairRequest from '../models/RepairRequest'
import Task from '../models/Task'
import User from '../models/User'

async function run() {
  const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/medical-task-management'
  console.log('Connecting to MongoDB:', uri)
  await mongoose.connect(uri)

  try {
    // Delete seeded equipment by known serial numbers
    const eqResult = await Equipment.deleteMany({
      serialNumber: { $in: ['XR-2000-0001', 'EN-002-0001', 'MRI-3000-0001', 'CT-640-0001'] }
    })

    // Delete seeded repair requests by known seeded emails
    const rrResult = await RepairRequest.deleteMany({
      email: { $in: ['radiology@cityhospital.local', 'endoscopy@cityhospital.local'] }
    })

    // Delete seeded task by known title
    const taskResult = await Task.deleteMany({ title: 'Fix X-Ray error' })

    // Delete seeded users by known emails
    const userResult = await User.deleteMany({
      email: { $in: ['seed_admin@demo.local', 'seed_tech@demo.local', 'seed_staff@demo.local'] }
    })

    console.log('Cleanup results:', {
      equipmentDeleted: (eqResult as any).deletedCount ?? 0,
      repairRequestsDeleted: (rrResult as any).deletedCount ?? 0,
      tasksDeleted: (taskResult as any).deletedCount ?? 0,
      usersDeleted: (userResult as any).deletedCount ?? 0
    })
  } catch (err) {
    console.error('Cleanup error:', err)
  } finally {
    await mongoose.disconnect()
  }
}

run().then(() => process.exit(0)).catch(() => process.exit(1))