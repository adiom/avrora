'use client';

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { X } from 'lucide-react';
import SuperArtifactViewer from './superartifact/SuperArtifactViewer';

interface SuperArtifactModalProps {
  isOpen: boolean;
  onClose: () => void;
  artifact?: {
    id: string;
    type: string;
    title: string;
    content: string;
  };
}

export function SuperArtifactModal({
  isOpen,
  onClose,
  artifact,
}: SuperArtifactModalProps) {
  //console.log('[SuperArtifactModal] Render props:', { isOpen, artifact });
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle className="text-xl font-semibold">
              SuperArtifact: {artifact?.title || 'Загрузка...'}
            </DialogTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={onClose}
              className="h-8 w-8 p-0"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </DialogHeader>

        {artifact ? (
          <div className="mt-4">
            <SuperArtifactViewer
              documentId={artifact.id}
              initialState={{
                id: artifact.id,
                type: artifact.type as any,
                title: artifact.title,
                content: artifact.content,
                language: 'javascript',
                visibility: 'private',
                createdAt: new Date(),
              }}
              editable={true}
            />
          </div>
        ) : (
          <div className="flex items-center justify-center h-64">
            <div className="text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4" />
              <p className="text-muted-foreground">Загрузка SuperArtifact...</p>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
