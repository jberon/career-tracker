import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  FileText,
  Globe,
  Mail,
  FilePlus,
  Trash2,
  ExternalLink,
  Copy,
  Building2,
  Sparkles,
} from "lucide-react";
import type { ImportantFile } from "@shared/schema";

const fileFormSchema = z.object({
  name: z.string().min(1, "Name is required"),
  type: z.string().min(1, "Type is required"),
  company: z.string().optional(),
  content: z.string().optional(),
});

type FileFormValues = z.infer<typeof fileFormSchema>;

const fileTypes = [
  { value: "website_link", label: "Website Link", icon: Globe },
  { value: "resume", label: "Resume", icon: FileText },
  { value: "cover_letter", label: "Cover Letter", icon: Mail },
  { value: "generated_message", label: "Generated Message", icon: Sparkles },
];

export default function ImportantFiles() {
  useDocumentTitle("Important Files");
  const { toast } = useToast();
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [selectedType, setSelectedType] = useState<string>("all");

  const { data: files, isLoading } = useQuery<ImportantFile[]>({
    queryKey: ["/api/files"],
  });

  const form = useForm<FileFormValues>({
    resolver: zodResolver(fileFormSchema),
    defaultValues: {
      name: "",
      type: "",
      company: "",
      content: "",
    },
  });

  const createFileMutation = useMutation({
    mutationFn: async (data: FileFormValues) => {
      return apiRequest("POST", "/api/files", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/files"] });
      toast({ title: "File added successfully" });
      setIsAddDialogOpen(false);
      form.reset();
    },
    onError: () => {
      toast({ title: "Failed to add file", variant: "destructive" });
    },
  });

  const deleteFileMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest("DELETE", `/api/files/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/files"] });
      toast({ title: "File deleted" });
    },
  });

  const onSubmit = (data: FileFormValues) => {
    createFileMutation.mutate(data);
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: "Copied to clipboard" });
  };

  const getTypeIcon = (type: string) => {
    const typeInfo = fileTypes.find((t) => t.value === type);
    if (typeInfo) {
      const Icon = typeInfo.icon;
      return <Icon className="h-4 w-4" />;
    }
    return <FileText className="h-4 w-4" />;
  };

  const getTypeLabel = (type: string) => {
    return fileTypes.find((t) => t.value === type)?.label || type;
  };

  const filteredFiles = files?.filter((file) => {
    if (selectedType === "all") return true;
    return file.type === selectedType;
  });

  const groupedFiles = {
    website_link: filteredFiles?.filter((f) => f.type === "website_link") || [],
    resume: filteredFiles?.filter((f) => f.type === "resume") || [],
    cover_letter: filteredFiles?.filter((f) => f.type === "cover_letter") || [],
    generated_message: filteredFiles?.filter((f) => f.type === "generated_message") || [],
  };

  if (isLoading) {
    return (
      <div className="p-8 space-y-6 max-w-5xl mx-auto">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[...Array(4)].map((_, i) => (
            <Card key={i}>
              <CardContent className="p-6">
                <Skeleton className="h-6 w-32 mb-2" />
                <Skeleton className="h-4 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="p-8 space-y-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold" data-testid="text-page-title">Important Files</h1>
          <p className="text-muted-foreground mt-1">
            Store your resume, cover letters, generated messages, and important links
          </p>
        </div>
        <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
          <DialogTrigger asChild>
            <Button data-testid="button-add-file">
              <FilePlus className="h-4 w-4 mr-2" />
              Add File
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Add Important File</DialogTitle>
              <DialogDescription>
                Add a new file, link, or message to your collection
              </DialogDescription>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="type"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Type</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-file-type">
                            <SelectValue placeholder="Select type" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {fileTypes.map((type) => (
                            <SelectItem key={type.value} value={type.value}>
                              <span className="flex items-center gap-2">
                                <type.icon className="h-4 w-4" />
                                {type.label}
                              </span>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Name</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="e.g., My Resume, Bank of America Cover Letter"
                          data-testid="input-file-name"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                {(form.watch("type") === "cover_letter" ||
                  form.watch("type") === "generated_message") && (
                  <FormField
                    control={form.control}
                    name="company"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Company</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="e.g., Bank of America"
                            data-testid="input-file-company"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}
                <FormField
                  control={form.control}
                  name="content"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {form.watch("type") === "website_link"
                          ? "URL"
                          : "Content"}
                      </FormLabel>
                      <FormControl>
                        {form.watch("type") === "website_link" ? (
                          <Input
                            placeholder="https://..."
                            data-testid="input-file-url"
                            {...field}
                          />
                        ) : (
                          <Textarea
                            placeholder="Paste your content here..."
                            className="min-h-[150px]"
                            data-testid="input-file-content"
                            {...field}
                          />
                        )}
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="flex justify-end gap-2 pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIsAddDialogOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={createFileMutation.isPending}
                    data-testid="button-save-file"
                  >
                    {createFileMutation.isPending ? "Saving..." : "Save File"}
                  </Button>
                </div>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-sm text-muted-foreground">Filter:</span>
        <Button
          variant={selectedType === "all" ? "default" : "outline"}
          size="sm"
          onClick={() => setSelectedType("all")}
          data-testid="filter-all"
        >
          All
        </Button>
        {fileTypes.map((type) => (
          <Button
            key={type.value}
            variant={selectedType === type.value ? "default" : "outline"}
            size="sm"
            onClick={() => setSelectedType(type.value)}
            data-testid={`filter-${type.value}`}
          >
            <type.icon className="h-3 w-3 mr-1" />
            {type.label}
          </Button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card data-testid="card-website-links">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Globe className="h-5 w-5 text-primary" />
              Website Links
            </CardTitle>
            <CardDescription>Your portfolio and important links</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {groupedFiles.website_link.length === 0 ? (
              <p className="text-sm text-muted-foreground">No website links yet</p>
            ) : (
              groupedFiles.website_link.map((file) => (
                <div
                  key={file.id}
                  className="flex items-center justify-between gap-2 p-3 rounded-md bg-muted/50"
                  data-testid={`file-item-${file.id}`}
                >
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{file.name}</p>
                    {file.content && (
                      <a
                        href={file.content}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm text-primary hover:underline truncate block"
                      >
                        {file.content}
                      </a>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    {file.content && (
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => window.open(file.content!, "_blank")}
                        data-testid={`button-open-${file.id}`}
                      >
                        <ExternalLink className="h-4 w-4" />
                      </Button>
                    )}
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => deleteFileMutation.mutate(file.id)}
                      data-testid={`button-delete-${file.id}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card data-testid="card-resumes">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <FileText className="h-5 w-5 text-primary" />
              Resume
            </CardTitle>
            <CardDescription>Your current resume versions</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {groupedFiles.resume.length === 0 ? (
              <p className="text-sm text-muted-foreground">No resumes stored yet</p>
            ) : (
              groupedFiles.resume.map((file) => (
                <div
                  key={file.id}
                  className="flex items-center justify-between gap-2 p-3 rounded-md bg-muted/50"
                  data-testid={`file-item-${file.id}`}
                >
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{file.name}</p>
                    <p className="text-xs text-muted-foreground">
                      Added {new Date(file.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    {file.content && (
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => copyToClipboard(file.content!)}
                        data-testid={`button-copy-${file.id}`}
                      >
                        <Copy className="h-4 w-4" />
                      </Button>
                    )}
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => deleteFileMutation.mutate(file.id)}
                      data-testid={`button-delete-${file.id}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <Card data-testid="card-cover-letters">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Mail className="h-5 w-5 text-primary" />
            Cover Letters
          </CardTitle>
          <CardDescription>Cover letters organized by company</CardDescription>
        </CardHeader>
        <CardContent>
          {groupedFiles.cover_letter.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No cover letters yet. Use the Job Generator to create tailored cover letters!
            </p>
          ) : (
            <div className="space-y-3">
              {groupedFiles.cover_letter.map((file) => (
                <div
                  key={file.id}
                  className="p-4 rounded-md bg-muted/50 space-y-2"
                  data-testid={`file-item-${file.id}`}
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <p className="font-medium">{file.name}</p>
                      {file.company && (
                        <Badge variant="secondary">
                          <Building2 className="h-3 w-3 mr-1" />
                          {file.company}
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      {file.content && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => copyToClipboard(file.content!)}
                          data-testid={`button-copy-${file.id}`}
                        >
                          <Copy className="h-3 w-3 mr-1" />
                          Copy
                        </Button>
                      )}
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => deleteFileMutation.mutate(file.id)}
                        data-testid={`button-delete-${file.id}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  {file.content && (
                    <p className="text-sm text-muted-foreground line-clamp-3">
                      {file.content}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card data-testid="card-generated-messages">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Sparkles className="h-5 w-5 text-primary" />
            Generated Messages
          </CardTitle>
          <CardDescription>
            LinkedIn outreach messages and other generated content
          </CardDescription>
        </CardHeader>
        <CardContent>
          {groupedFiles.generated_message.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No generated messages yet. Use the Job Generator to create LinkedIn outreach messages!
            </p>
          ) : (
            <div className="space-y-3">
              {groupedFiles.generated_message.map((file) => (
                <div
                  key={file.id}
                  className="p-4 rounded-md bg-muted/50 space-y-2"
                  data-testid={`file-item-${file.id}`}
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <p className="font-medium">{file.name}</p>
                      {file.company && (
                        <Badge variant="secondary">
                          <Building2 className="h-3 w-3 mr-1" />
                          {file.company}
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      {file.content && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => copyToClipboard(file.content!)}
                          data-testid={`button-copy-${file.id}`}
                        >
                          <Copy className="h-3 w-3 mr-1" />
                          Copy
                        </Button>
                      )}
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => deleteFileMutation.mutate(file.id)}
                        data-testid={`button-delete-${file.id}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  {file.content && (
                    <p className="text-sm text-muted-foreground line-clamp-3">
                      {file.content}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="bg-primary/5 border-primary/20" data-testid="card-tips">
        <CardContent className="p-6">
          <h3 className="font-semibold mb-2">Tips for Using Important Files</h3>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li>
              Store your portfolio website link so you can easily share it with recruiters
            </li>
            <li>
              Save generated cover letters and messages to track what you&apos;ve sent to each company
            </li>
            <li>
              Keep your resume text here to quickly copy and paste into applications
            </li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
