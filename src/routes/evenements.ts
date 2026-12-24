import { Router, Request, Response } from 'express';
import { z } from 'zod';
import prisma from '../lib/prisma';
import { authMiddleware, optionalAuth, roleMiddleware } from '../middleware/auth';
import { publishedFilter, isVisible } from '../lib/visibility';
import { parsePagination } from '../lib/query';

const router = Router();

const evenementSchema = z.object({
  titre: z.string().min(1).max(200),
  slug: z.string().min(1).max(200).regex(/^[a-z0-9-]+$/),
  description: z.string().optional(),
  date: z.string(),
  heure: z.string().optional(),
  lieu: z.string().optional(),
  type: z.string().optional(),
  inscriptionOuverte: z.boolean().optional(),
  placesLimitees: z.boolean().optional(),
  image: z.string().optional(),
  published: z.boolean().optional()
});

// GET /api/evenements
router.get('/', optionalAuth, async (req: Request, res: Response) => {
  try {
    const page = parsePagination(req);
    if (!page.ok) return res.status(400).json({ success: false, error: page.error });
    const { limit, offset } = page;
    const { upcoming } = req.query;

    const where: any = { ...publishedFilter(req) };
    if (upcoming === 'true') {
      where.date = { gte: new Date() };
    }

    const [evenements, total] = await Promise.all([
      prisma.evenement.findMany({
        where,
        take: limit,
        skip: offset,
        orderBy: { date: 'asc' }
      }),
      prisma.evenement.count({ where })
    ]);

    res.json({
      success: true,
      data: evenements,
      meta: { total, limit, offset }
    });
  } catch (error) {
    console.error('Get evenements error:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

// GET /api/evenements/:slug
router.get('/:slug', optionalAuth, async (req: Request, res: Response) => {
  try {
    const { slug } = req.params;
    const evenement = await prisma.evenement.findUnique({ where: { slug } });

    if (!evenement || !isVisible(req, evenement)) {
      return res.status(404).json({ success: false, error: 'Evenement not found' });
    }

    res.json({ success: true, data: evenement });
  } catch (error) {
    console.error('Get evenement error:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

// POST /api/evenements
router.post('/', authMiddleware, async (req: Request, res: Response) => {
  try {
    const data = evenementSchema.parse(req.body);
    const evenement = await prisma.evenement.create({
      data: { ...data, date: new Date(data.date) }
    });
    res.status(201).json({ success: true, data: evenement });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ success: false, error: 'Validation error', details: error.issues });
    }
    console.error('Create evenement error:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

// PUT /api/evenements/:id
router.put('/:id', authMiddleware, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const data = evenementSchema.partial().parse(req.body);
    const evenement = await prisma.evenement.update({
      where: { id },
      data: { ...data, date: data.date ? new Date(data.date) : undefined }
    });
    res.json({ success: true, data: evenement });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ success: false, error: 'Validation error', details: error.issues });
    }
    console.error('Update evenement error:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

// DELETE /api/evenements/:id
router.delete('/:id', authMiddleware, roleMiddleware(['admin']), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    await prisma.evenement.delete({ where: { id } });
    res.json({ success: true, message: 'Evenement deleted successfully' });
  } catch (error) {
    console.error('Delete evenement error:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

export default router;
