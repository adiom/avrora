import { redirect } from 'next/navigation';

// Backward compatibility redirect
// This page has been moved to /telegram/inbox
export default function MessagesPage() {
  redirect('/telegram/inbox');
}
