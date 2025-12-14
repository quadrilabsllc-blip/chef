import { query, mutation, internalMutation, internalQuery } from "./_generated/server";
import { v } from "convex/values";
import { Id } from "./_generated/dataModel";

// Record a traffic event
export const recordTraffic = internalMutation({
  args: {
    endpoint: v.string(),
    userId: v.optional(v.id("sessions")),
    userAgent: v.optional(v.string()),
    ip: v.optional(v.string()),
    responseTime: v.optional(v.number()),
    statusCode: v.optional(v.number()),
    method: v.optional(v.string()),
    size: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const {
      endpoint,
      userId,
      userAgent,
      ip,
      responseTime,
      statusCode,
      method,
      size,
    } = args;

    await ctx.db.insert("traffic", {
      timestamp: Date.now(),
      endpoint,
      userId,
      userAgent,
      ip,
      responseTime,
      statusCode,
      method,
      size,
    });
  },
});

// Get traffic data for a specific endpoint
export const getTrafficByEndpoint = query({
  args: {
    endpoint: v.string(),
    startTimestamp: v.number(),
    endTimestamp: v.number(),
  },
  returns: v.array(
    v.object({
      _id: v.id("traffic"),
      timestamp: v.number(),
      endpoint: v.string(),
      userId: v.optional(v.id("sessions")),
      userAgent: v.optional(v.string()),
      ip: v.optional(v.string()),
      responseTime: v.optional(v.number()),
      statusCode: v.optional(v.number()),
      method: v.optional(v.string()),
      size: v.optional(v.number()),
    })
  ),
  handler: async (ctx, args) => {
    const { endpoint, startTimestamp, endTimestamp } = args;

    const allTrafficForEndpoint = await ctx.db
      .query("traffic")
      .withIndex("byEndpoint", (q) =>
        q.eq("endpoint", endpoint)
      )
      .collect();
    
    const results = allTrafficForEndpoint.filter(item =>
      item.timestamp >= startTimestamp && item.timestamp <= endTimestamp
    );
    
    return results.sort((a, b) => b.timestamp - a.timestamp);
  },
});

// Get traffic data for a specific user
export const getTrafficByUser = query({
  args: {
    userId: v.id("sessions"),
    startTimestamp: v.number(),
    endTimestamp: v.number(),
  },
  returns: v.array(
    v.object({
      _id: v.id("traffic"),
      timestamp: v.number(),
      endpoint: v.string(),
      userId: v.optional(v.id("sessions")),
      userAgent: v.optional(v.string()),
      ip: v.optional(v.string()),
      responseTime: v.optional(v.number()),
      statusCode: v.optional(v.number()),
      method: v.optional(v.string()),
      size: v.optional(v.number()),
    })
  ),
  handler: async (ctx, args) => {
    const { userId, startTimestamp, endTimestamp } = args;

    const allTrafficForUser = await ctx.db
      .query("traffic")
      .withIndex("byUserId", (q) =>
        q.eq("userId", userId)
      )
      .collect();
    
    const results = allTrafficForUser.filter(item =>
      item.timestamp >= startTimestamp && item.timestamp <= endTimestamp
    );
    
    return results.sort((a, b) => b.timestamp - a.timestamp);
 },
});

// Get overall traffic statistics
export const getTrafficStats = query({
  args: {
    startTimestamp: v.number(),
    endTimestamp: v.number(),
  },
  returns: v.object({
    totalRequests: v.number(),
    avgResponseTime: v.optional(v.number()),
    errorRate: v.number(),
    topEndpoints: v.array(
      v.object({
        endpoint: v.string(),
        count: v.number(),
      })
    ),
  }),
  handler: async (ctx, args) => {
    const { startTimestamp, endTimestamp } = args;

    // Get all traffic records in the time range
    const allTraffic = await ctx.db
      .query("traffic")
      .order("desc")
      .collect()
      .then(traffic =>
        traffic.filter(item =>
          item.timestamp >= startTimestamp && item.timestamp <= endTimestamp
        )
      );

    if (allTraffic.length === 0) {
      return {
        totalRequests: 0,
        avgResponseTime: undefined,
        errorRate: 0,
        topEndpoints: [],
      };
    }

    // Calculate total requests
    const totalRequests = allTraffic.length;

    // Calculate average response time
    const responseTimeSum = allTraffic
      .filter(item => item.responseTime !== undefined)
      .reduce((sum, item) => sum + (item.responseTime || 0), 0);
    
    const responseTimeCount = allTraffic.filter(item => item.responseTime !== undefined).length;
    const avgResponseTime = responseTimeCount > 0 ? responseTimeSum / responseTimeCount : undefined;

    // Calculate error rate (status codes 400 and above)
    const errorCount = allTraffic.filter(item => 
      item.statusCode !== undefined && item.statusCode >= 400
    ).length;
    
    const errorRate = totalRequests > 0 ? (errorCount / totalRequests) * 100 : 0;

    // Get top endpoints
    const endpointCounts = new Map<string, number>();
    allTraffic.forEach(item => {
      const current = endpointCounts.get(item.endpoint) || 0;
      endpointCounts.set(item.endpoint, current + 1);
    });

    const topEndpoints = Array.from(endpointCounts.entries())
      .map(([endpoint, count]) => ({ endpoint, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10); // Top 10 endpoints

    return {
      totalRequests,
      avgResponseTime,
      errorRate,
      topEndpoints,
    };
  },
});

// Get traffic data for a time range
export const getTrafficByTimeRange = query({
  args: {
    startTimestamp: v.number(),
    endTimestamp: v.number(),
    groupBy: v.union(
      v.literal("hour"),
      v.literal("day"),
      v.literal("week")
    ),
  },
  returns: v.array(
    v.object({
      timestamp: v.number(),
      requestCount: v.number(),
      avgResponseTime: v.optional(v.number()),
      errorRate: v.number(),
    })
  ),
  handler: async (ctx, args) => {
    const { startTimestamp, endTimestamp, groupBy } = args;

    const allTraffic = await ctx.db
      .query("traffic")
      .order("desc")
      .collect()
      .then(traffic =>
        traffic.filter(item =>
          item.timestamp >= startTimestamp && item.timestamp <= endTimestamp
        )
      );

    if (allTraffic.length === 0) {
      return [];
    }

    // Group traffic data based on the specified grouping
    const groupedData = new Map<number, {
      requests: number;
      responseTimeSum: number;
      responseTimeCount: number;
      errorCount: number;
    }>();

    const groupingInterval = getGroupingInterval(groupBy);

    allTraffic.forEach(item => {
      const groupedTimestamp = Math.floor(item.timestamp / groupingInterval) * groupingInterval;
      
      if (!groupedData.has(groupedTimestamp)) {
        groupedData.set(groupedTimestamp, {
          requests: 0,
          responseTimeSum: 0,
          responseTimeCount: 0,
          errorCount: 0,
        });
      }

      const group = groupedData.get(groupedTimestamp)!;
      group.requests++;
      
      if (item.responseTime !== undefined) {
        group.responseTimeSum += item.responseTime;
        group.responseTimeCount++;
      }
      
      if (item.statusCode !== undefined && item.statusCode >= 400) {
        group.errorCount++;
      }
    });

    // Convert grouped data to the required format
    const result = Array.from(groupedData.entries())
      .map(([timestamp, data]) => ({
        timestamp,
        requestCount: data.requests,
        avgResponseTime: data.responseTimeCount > 0 ? data.responseTimeSum / data.responseTimeCount : undefined,
        errorRate: (data.errorCount / data.requests) * 100,
      }))
      .sort((a, b) => a.timestamp - b.timestamp);

    return result;
  },
});

// Helper function to get grouping interval in milliseconds
function getGroupingInterval(groupBy: "hour" | "day" | "week"): number {
  switch (groupBy) {
    case "hour":
      return 60 * 60 * 1000; // 1 hour in milliseconds
    case "day":
      return 24 * 60 * 60 * 1000; // 1 day in milliseconds
    case "week":
      return 7 * 24 * 60 * 1000; // 1 week in milliseconds
    default:
      return 24 * 60 * 60 * 1000; // Default to day
  }
}

// Clean up old traffic data (for maintenance)
export const cleanupOldTrafficData = internalMutation({
  args: {
    olderThanTimestamp: v.number(),
  },
  handler: async (ctx, args) => {
    const { olderThanTimestamp } = args;

    // Get all traffic records older than the specified timestamp
    const allTraffic = await ctx.db
      .query("traffic")
      .order("desc")
      .collect();

    const oldTraffic = allTraffic.filter(item =>
      item.timestamp < olderThanTimestamp
    );

    // Delete each old traffic record
    for (const trafficRecord of oldTraffic) {
      await ctx.db.delete(trafficRecord._id);
    }

    return { deletedCount: oldTraffic.length };
  },
});