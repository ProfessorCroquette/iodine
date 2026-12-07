export interface Book {
    id: string;
    title: string;
    author: string;
    note: string | null;
    year: string | null;
    filePath: string | null;
}