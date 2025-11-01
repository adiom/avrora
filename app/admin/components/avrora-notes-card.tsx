import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  FileText, 
  Database, 
  ArrowRight,
  AlertTriangle,
  CheckCircle,
  RefreshCw
} from 'lucide-react';
import { getAvroraNotesCount, migrateNotesToEmbeddings } from '@/lib/actions/admin';

interface AvroraNotesCardProps {
  brief?: boolean;
}

export async function AvroraNotesCard({ brief = false }: AvroraNotesCardProps) {
  let notesCount = 0;
  let error = null;
  
  try {
    notesCount = await getAvroraNotesCount();
  } catch (err) {
    error = err instanceof Error ? err.message : 'Failed to load notes count';
  }

  const hasNotes = notesCount > 0;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Avrora Notes
            </CardTitle>
            <CardDescription>
              Fallback notes when embedding API is unavailable
            </CardDescription>
          </div>
          {hasNotes && (
            <Badge variant="secondary" className="h-6">
              {notesCount} notes
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {error && (
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        
        {hasNotes ? (
          <div className="space-y-4">
            <Alert>
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>
                {notesCount} notes found. These were saved when embedding API was unavailable.
                You can migrate them to memory with embeddings when API is working.
              </AlertDescription>
            </Alert>
            
            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-muted text-yellow-600">
                  <FileText className="h-4 w-4" />
                </div>
                <div>
                  <p className="font-medium">Notes to Migrate</p>
                  <p className="text-xs text-muted-foreground">
                    Convert to memory with embeddings
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="secondary">{notesCount}</Badge>
                <ArrowRight className="h-4 w-4 text-muted-foreground" />
                <Badge variant="default">Memory</Badge>
              </div>
            </div>
            
            {!brief && (
              <form
                action={async () => {
                  'use server';
                  try {
                    await migrateNotesToEmbeddings();
                  } catch (err) {
                    console.error('Migration failed:', err);
                    throw err;
                  }
                }}
                className="flex gap-2"
              >
                <Button 
                  type="submit" 
                  className="flex items-center gap-2"
                  variant="default"
                >
                  <RefreshCw className="h-4 w-4" />
                  Migrate to Embeddings
                </Button>
                <Button 
                  type="button"
                  variant="outline"
                  disabled
                >
                  Test API First
                </Button>
              </form>
            )}
          </div>
        ) : (
          <div className="flex items-center justify-center py-8">
            <div className="text-center space-y-2">
              <CheckCircle className="h-8 w-8 text-green-500 mx-auto" />
              <p className="text-sm font-medium">No notes to migrate</p>
              <p className="text-xs text-muted-foreground">
                All data is already stored with embeddings
              </p>
            </div>
          </div>
        )}
        
        {brief && hasNotes && (
          <div className="text-center">
            <p className="text-xs text-muted-foreground">
              View full details to migrate notes
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
