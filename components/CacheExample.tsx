'use cache';
import { cache } from 'react';

// Example of using the new "use cache" directive in Next.js 16
// This component demonstrates how to cache expensive computations

interface ExpensiveComponentProps {
  userId: string;
}

// Example of a function that could be expensive to compute
const fetchUserData = cache(async (userId: string) => {
  // Simulate API call delay
  await new Promise((resolve) => setTimeout(resolve, 1000));

  return {
    id: userId,
    name: `User ${userId}`,
    role: 'admin',
    permissions: ['read', 'write', 'delete'],
  };
});

export async function ExpensiveComponent({ userId }: ExpensiveComponentProps) {
  const userData = await fetchUserData(userId);

  return (
    <div className="p-4 border rounded-md">
      <h3 className="text-lg font-semibold">{userData.name}</h3>
      <p>Role: {userData.role}</p>
      <p>Permissions: {userData.permissions.join(', ')}</p>
    </div>
  );
}

// Example of a component that uses caching strategy
export function CacheExample() {
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold">Next.js 16 Cache Components Example</h2>
      <p>
        This demonstrates the new "use cache" directive available in Next.js 16,
        which allows you to cache expensive computations and data fetching
        operations.
      </p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <ExpensiveComponent userId="user-1" />
        <ExpensiveComponent userId="user-2" />
      </div>
      <p className="text-sm text-gray-500 mt-4">
        Note: The second component will render faster due to caching if it uses
        the same userId
      </p>
    </div>
  );
}
