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
