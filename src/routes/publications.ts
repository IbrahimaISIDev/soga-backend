import { Router, Request, Response } from 'express';
import { z } from 'zod';
import prisma from '../lib/prisma';
import { authMiddleware, optionalAuth, roleMiddleware } from '../middleware/auth';
import { publishedFilter, isVisible } from '../lib/visibility';
import { parsePagination, parseYear } from '../lib/query';

const router = Router();

const publicationSchema = z.object({
  titre: z.string().min(1).max(200),
  slug: z.string().min(1).max(200).regex(/^[a-z0-9-]+$/),
  type: z.string().optional(),
  auteurs: z.array(z.string()).optional(),
  thematique: z.string().optional(),
  description: z.string().optional(),
  image: z.string().optional(),
  fichier: z.string().optional(),
  telechargeable: z.boolean().optional(),
  date: z.string().optional(),
  published: z.boolean().optional()
});

router.get('/', optionalAuth, async (req: Request, res: Response) => {
  try {
    const page = parsePagination(req);
    if (!page.ok) return res.status(400).json({ success: false, error: page.error });
    const { limit, offset } = page;
    const yearParam = parseYear(req);
    if (!yearParam.ok) return res.status(400).json({ success: false, error: yearParam.error });
    const { year } = yearParam;
    const where: any = { ...publishedFilter(req) };
    if (year) {
      const yearNum = year;
      where.date = {
        gte: new Date(`${yearNum}-01-01`),
        lt: new Date(`${yearNum + 1}-01-01`)
      };
    }
    const [publications, total] = await Promise.all([
      prisma.publication.findMany({ where, take: limit, skip: offset, orderBy: { date: 'desc' } }),
      prisma.publication.count({ where })
    ]);
    res.json({ success: true, data: publications, meta: { total, limit, offset } });
  } catch (error) {
    console.error('Get publications error:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

router.get('/:slug', optionalAuth, async (req: Request, res: Response) => {
  try {
    const publication = await prisma.publication.findUnique({ where: { slug: req.params.slug } });
    if (!publication || !isVisible(req, publication)) return res.status(404).json({ success: false, error: 'Publication not found' });
    res.json({ success: true, data: publication });
  } catch (error) {
    console.error('Get publication error:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

router.post('/', authMiddleware, async (req: Request, res: Response) => {
  try {
    const data = publicationSchema.parse(req.body);
    const publication = await prisma.publication.create({
      data: { ...data, date: data.date ? new Date(data.date) : new Date() }
    });
    res.status(201).json({ success: true, data: publication });
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ success: false, error: 'Validation error', details: error.issues });
    console.error('Create publication error:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

router.put('/:id', authMiddleware, async (req: Request, res: Response) => {
  try {
    const data = publicationSchema.partial().parse(req.body);
    const publication = await prisma.publication.update({
      where: { id: req.params.id },
      data: { ...data, date: data.date ? new Date(data.date) : undefined }
    });
    res.json({ success: true, data: publication });
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ success: false, error: 'Validation error', details: error.issues });
    console.error('Update publication error:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

router.delete('/:id', authMiddleware, roleMiddleware(['admin']), async (req: Request, res: Response) => {
  try {
    await prisma.publication.delete({ where: { id: req.params.id } });
    res.json({ success: true, message: 'Publication deleted successfully' });
  } catch (error) {
    console.error('Delete publication error:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

export default router;
