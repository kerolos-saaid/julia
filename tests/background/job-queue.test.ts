/**
 * Tests for Job Queue
 */

import { describe, it, expect, beforeEach, afterEach } from 'bun:test';
import { InMemoryJobQueue } from '../../src/background/job-queue.js';
import { JobType } from '../../src/background/interfaces.js';

describe('InMemoryJobQueue', () => {
  let jobQueue: InMemoryJobQueue;

  beforeEach(() => {
    jobQueue = new InMemoryJobQueue();
  });

  afterEach(() => {
    jobQueue.stop();
  });

  it('should add jobs to the queue', async () => {
    const job = await jobQueue.addJob('impression_analysis', { userId: 'test' });
    
    expect(job).toBeDefined();
    expect(job.type).toBe('impression_analysis');
    expect(job.data).toEqual({ userId: 'test' });
    expect(job.attempts).toBe(0);
    expect(job.priority).toBe(0);
  });

  it('should add jobs with custom options', async () => {
    const job = await jobQueue.addJob('boredom_check', { channelId: 'test' }, {
      priority: 5,
      maxAttempts: 5,
      delay: 1000
    });
    
    expect(job.priority).toBe(5);
    expect(job.maxAttempts).toBe(5);
    expect(job.scheduledAt).toBeDefined();
  });

  it('should process jobs in priority order', async () => {
    const processedJobs: string[] = [];

    // Register a test handler
    jobQueue.registerHandler('impression_analysis', async (job) => {
      processedJobs.push(job.data.name);
      return { success: true };
    });

    // Add jobs with different priorities
    await jobQueue.addJob('impression_analysis', { name: 'low' }, { priority: 1 });
    await jobQueue.addJob('impression_analysis', { name: 'high' }, { priority: 10 });
    await jobQueue.addJob('impression_analysis', { name: 'medium' }, { priority: 5 });

    // Process jobs
    await jobQueue.processNext();
    await jobQueue.processNext();
    await jobQueue.processNext();

    expect(processedJobs).toEqual(['high', 'medium', 'low']);
  });

  it('should retry failed jobs with exponential backoff', async () => {
    let attempts = 0;
    
    jobQueue.registerHandler('impression_analysis', async (job) => {
      attempts++;
      if (attempts < 3) {
        return { success: false, error: 'Temporary failure', shouldRetry: true };
      }
      return { success: true };
    });

    const job = await jobQueue.addJob('impression_analysis', { test: true });
    
    // Process the job multiple times
    await jobQueue.processNext(); // First attempt - fails
    expect(attempts).toBe(1);
    
    // Job should be rescheduled with delay
    const retrievedJob = jobQueue.getJob(job.id);
    expect(retrievedJob?.scheduledAt).toBeDefined();
    expect(retrievedJob?.attempts).toBe(1);
  });

  it('should provide accurate queue statistics', async () => {
    await jobQueue.addJob('impression_analysis', { test: 1 });
    await jobQueue.addJob('boredom_check', { test: 2 });
    
    const stats = await jobQueue.getStats();
    
    expect(stats.pending).toBe(2);
    expect(stats.processing).toBe(0);
    expect(stats.completed).toBe(0);
    expect(stats.failed).toBe(0);
  });

  it('should start and stop processing correctly', () => {
    expect(() => jobQueue.start()).not.toThrow();
    expect(() => jobQueue.stop()).not.toThrow();
    
    // Should handle multiple starts/stops gracefully
    jobQueue.start();
    jobQueue.start(); // Should not throw
    jobQueue.stop();
    jobQueue.stop(); // Should not throw
  });

  it('should cleanup old jobs', async () => {
    // Add some jobs
    const job1 = await jobQueue.addJob('impression_analysis', { test: 1 });
    const job2 = await jobQueue.addJob('impression_analysis', { test: 2 });
    
    // Manually mark jobs as completed and old
    const oldJob = jobQueue.getJob(job1.id);
    if (oldJob) {
      oldJob.createdAt = new Date(Date.now() - 25 * 60 * 60 * 1000); // 25 hours ago
    }
    
    // Cleanup should remove old jobs
    jobQueue.cleanup(24);
    
    // Recent job should still exist
    expect(jobQueue.getJob(job2.id)).toBeDefined();
  });
});