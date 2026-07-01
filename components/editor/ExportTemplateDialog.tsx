'use client'

import { useState } from 'react'
import type { TemplateCategory } from '@/types/template'
import { TEMPLATE_CATEGORIES } from '@/utils/templates'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'

interface ExportTemplateDialogProps {
  open: boolean
  busy?: boolean
  defaultId?: string
  defaultName?: string
  onOpenChange: (open: boolean) => void
  onExport: (catalog: {
    id: string
    description: string
    category: TemplateCategory
    tags: string[]
    gradientClass: string
    badge?: 'popular' | 'new' | 'hot'
    author?: string
  }) => void | Promise<void>
}

const CATEGORY_OPTIONS = TEMPLATE_CATEGORIES.filter((cat) => cat.id !== 'all')

export function ExportTemplateDialog({
  open,
  busy,
  defaultId = '',
  defaultName = '',
  onOpenChange,
  onExport,
}: ExportTemplateDialogProps) {
  const [id, setId] = useState(defaultId)
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState<TemplateCategory>('neon')
  const [tags, setTags] = useState('')
  const [gradientClass, setGradientClass] = useState(
    'bg-gradient-to-br from-primary via-indigo-800 to-blue-900',
  )
  const [author, setAuthor] = useState('Wave Studio')

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Export template JSON</DialogTitle>
          <DialogDescription>
            Download a built-in catalog JSON file from the current editor state. Audio is not
            included.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="export-template-id">Template id</Label>
            <Input
              id="export-template-id"
              value={id}
              placeholder={defaultName || 'my-template'}
              onChange={(e) => setId(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="export-template-description">Description</Label>
            <Textarea
              id="export-template-description"
              value={description}
              rows={3}
              placeholder="Short catalog description"
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Category</Label>
            <Select value={category} onValueChange={(value) => setCategory(value as TemplateCategory)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CATEGORY_OPTIONS.map((cat) => (
                  <SelectItem key={cat.id} value={cat.id}>
                    {cat.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="export-template-tags">Tags (comma-separated)</Label>
            <Input
              id="export-template-tags"
              value={tags}
              placeholder="Glow, Bass, Text"
              onChange={(e) => setTags(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="export-template-gradient">Preview gradient classes</Label>
            <Input
              id="export-template-gradient"
              value={gradientClass}
              onChange={(e) => setGradientClass(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="export-template-author">Author</Label>
            <Input
              id="export-template-author"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
            />
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" appButton="export-template-cancel" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="button"
            appButton="export-template-download"
            disabled={busy}
            onClick={() =>
              void onExport({
                id: id.trim() || defaultName.trim().toLowerCase().replace(/\s+/g, '-') || 'template',
                description: description.trim() || 'Custom template',
                category,
                tags: tags
                  .split(',')
                  .map((tag) => tag.trim())
                  .filter(Boolean),
                gradientClass: gradientClass.trim(),
                author: author.trim() || 'Wave Studio',
              })
            }
          >
            Download JSON
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
