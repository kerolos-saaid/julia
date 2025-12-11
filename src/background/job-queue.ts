/**
 * In-Memory Job Queue Implementation
 * Provides a simple job queue system for background processing without external dependencies
 */

import { 
  JobQueue, 
  BackgroundJob, 
  JobType, 
  JobOptions, 
  QueueStats, 
  JobResult 
} from './interfaces.js';

export class InMemoryJobQueue implements JobQueue {
  private jobs: Map<string, BackgroundJob> = new Map();
  private pendingJobs: string[] = [];
  private processingJobs: Set<string> = new Set();
  private completedJobs: Set<string> = new Set();
  private failedJobs: Set<string> = new Set();
  
  private isProcessing = false;
  private processingInterval?: NodeJS.Timeout;
  private jobHandlers: Map<JobType, (job: BackgroundJob) => Promise<JobResult>> = new Map();
  
  private readonly PROCESSING_INTERVAL_MS = 1000; // Process jobs every second
  private readonly DEFAULT_MAX_ATTEMPTS = 3;

  constructor() {
    this.setupDefaultHandlers();
  }

  /**
   * Add a job to the queue
   */
  async addJob(type: JobType, data: any, options: JobOptions = {}): Promise<BackgroundJob> {
    const job: BackgroundJob = {
      id: this.generateJobId(),
      type,
      data,
      priority: options.priority || 0,
      createdAt: new Date(),
      scheduledAt: options.delay ? new Date(Date.now() + options.delay) : undefined,
      attempts: 0,
      maxAttempts: options.maxAttempts || this.DEFAULT_MAX_ATTEMPTS,
    };

    this.jobs.set(job.id, job);
    
    // Add to pending queue, sorted by priority (higher priority first)
    this.insertJobByPriority(job.id);
    
    console.log(`📋 Job ${job.id} (${type}) added to queue`);
    return job;
  }

  /**
   * Process the next job in the queue
   */
  async processNext(): Promise<boolean> {
    if (this.pendingJobs.length === 0) {
      return false;
    }

    const jobId = this.pendingJobs.shift()!;
    const job = this.jobs.get(jobId);
    
    if (!job) {
      console.error(`❌ Job ${jobId} not found in job map`);
      return false;
    }

    // Check if job is scheduled for later
    if (job.scheduledAt && job.scheduledAt > new Date()) {
      // Put it back at the end of the queue
      this.pendingJobs.push(jobId);
      return false;
    }

    this.processingJobs.add(jobId);
    job.attempts++;

    console.log(`⚙️ Processing job ${jobId} (${job.type}) - attempt ${job.attempts}/${job.maxAttempts}`);

    try {
      const handler = this.jobHandlers.get(job.type);
      if (!handler) {
        throw new Error(`No handler registered for job type: ${job.type}`);
      }

      const result = await handler(job);
      
      if (result.success) {
        this.processingJobs.delete(jobId);
        this.completedJobs.add(jobId);
        console.log(`✅ Job ${jobId} completed successfully`);
      } else {
        await this.handleJobFailure(job, result.error || 'Unknown error', result.shouldRetry);
      }
      
      return true;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      await this.handleJobFailure(job, errorMessage, true);
      return true;
    }
  }

  /**
   * Start the job processor
   */
  start(): void {
    if (this.isProcessing) {
      console.log('⚠️ Job processor is already running');
      return;
    }

    this.isProcessing = true;
    console.log('🚀 Starting job processor');
    
    this.processingInterval = setInterval(async () => {
      try {
        await this.processNext();
      } catch (error) {
        console.error('❌ Error in job processing loop:', error);
      }
    }, this.PROCESSING_INTERVAL_MS);
  }

  /**
   * Stop the job processor
   */
  stop(): void {
    if (!this.isProcessing) {
      console.log('⚠️ Job processor is not running');
      return;
    }

    this.isProcessing = false;
    
    if (this.processingInterval) {
      clearInterval(this.processingInterval);
      this.processingInterval = undefined;
    }
    
    console.log('🛑 Job processor stopped');
  }

  /**
   * Get queue statistics
   */
  async getStats(): Promise<QueueStats> {
    return {
      pending: this.pendingJobs.length,
      processing: this.processingJobs.size,
      completed: this.completedJobs.size,
      failed: this.failedJobs.size,
    };
  }

  /**
   * Register a job handler for a specific job type
   */
  registerHandler(type: JobType, handler: (job: BackgroundJob) => Promise<JobResult>): void {
    this.jobHandlers.set(type, handler);
    console.log(`📝 Registered handler for job type: ${type}`);
  }

  /**
   * Get job by ID
   */
  getJob(jobId: string): BackgroundJob | undefined {
    return this.jobs.get(jobId);
  }

  /**
   * Clear completed and failed jobs (cleanup)
   */
  cleanup(olderThanHours: number = 24): void {
    const cutoffTime = new Date(Date.now() - olderThanHours * 60 * 60 * 1000);
    let cleanedCount = 0;

    this.jobs.forEach((job, jobId) => {
      if (job.createdAt < cutoffTime && 
          (this.completedJobs.has(jobId) || this.failedJobs.has(jobId))) {
        this.jobs.delete(jobId);
        this.completedJobs.delete(jobId);
        this.failedJobs.delete(jobId);
        cleanedCount++;
      }
    });

    if (cleanedCount > 0) {
      console.log(`🧹 Cleaned up ${cleanedCount} old jobs`);
    }
  }

  private async handleJobFailure(job: BackgroundJob, error: string, shouldRetry: boolean = true): Promise<void> {
    this.processingJobs.delete(job.id);
    job.error = error;

    if (shouldRetry && job.attempts < job.maxAttempts) {
      // Retry with exponential backoff
      const delay = Math.pow(2, job.attempts) * 1000; // 2s, 4s, 8s, etc.
      job.scheduledAt = new Date(Date.now() + delay);
      this.pendingJobs.push(job.id);
      console.log(`🔄 Job ${job.id} will retry in ${delay}ms (attempt ${job.attempts + 1}/${job.maxAttempts})`);
    } else {
      this.failedJobs.add(job.id);
      console.error(`❌ Job ${job.id} failed permanently: ${error}`);
    }
  }

  private insertJobByPriority(jobId: string): void {
    const job = this.jobs.get(jobId)!;
    
    // Find the correct position to insert based on priority
    let insertIndex = this.pendingJobs.length;
    for (let i = 0; i < this.pendingJobs.length; i++) {
      const existingJobId = this.pendingJobs[i];
      if (!existingJobId) continue;
      const existingJob = this.jobs.get(existingJobId);
      if (existingJob && job.priority > existingJob.priority) {
        insertIndex = i;
        break;
      }
    }
    
    this.pendingJobs.splice(insertIndex, 0, jobId);
  }

  private generateJobId(): string {
    return `job_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private setupDefaultHandlers(): void {
    // Default handlers that log but don't actually process
    // These will be overridden by the actual processors
    this.registerHandler('impression_analysis', async (job) => {
      console.log(`🔍 Default impression analysis handler for job ${job.id}`);
      return { success: false, error: 'No handler registered', shouldRetry: false };
    });

    this.registerHandler('boredom_check', async (job) => {
      console.log(`😴 Default boredom check handler for job ${job.id}`);
      return { success: false, error: 'No handler registered', shouldRetry: false };
    });

    this.registerHandler('proactive_message', async (job) => {
      console.log(`💬 Default proactive message handler for job ${job.id}`);
      return { success: false, error: 'No handler registered', shouldRetry: false };
    });
  }
}