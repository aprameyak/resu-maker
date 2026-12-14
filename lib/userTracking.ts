interface UserStats {
  resumeCount: number;
  actionCounts: Record<string, number>;
  totalActions: number;
}

interface UserProfile {
  id: string;
  [key: string]: any;
  updated_at: string;
}

export async function trackUserAction(userId: string, action: string, metadata: Record<string, any> = {}): Promise<void> {
  try {
    const response = await fetch('/api/user-actions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, action, metadata }),
    });
    if (!response.ok) {
      console.error('Error tracking user action:', response.status);
    }
  } catch (error) {
    console.error('Error tracking user action:', error);
  }
}

export async function getUserStats(userId: string): Promise<UserStats> {
  try {
    const response = await fetch(`/api/user-actions?userId=${encodeURIComponent(userId)}`);
    if (!response.ok) {
      return { resumeCount: 0, actionCounts: {}, totalActions: 0 };
    }
    return await response.json();
  } catch (error) {
    console.error('Error getting user stats:', error);
    return { resumeCount: 0, actionCounts: {}, totalActions: 0 };
  }
}

// Update user profile
export async function updateUserProfile(userId: string, updates: Record<string, any>): Promise<UserProfile> {
  try {
    console.log('User profile update:', { userId, updates })
    return {
      id: userId,
      ...updates,
      updated_at: new Date().toISOString()
    }
  } catch (error) {
    console.error('Error updating user profile:', error)
    throw error
  }
}
