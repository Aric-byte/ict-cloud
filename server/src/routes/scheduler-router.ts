import { Router } from 'express';

import type { SchedulerService } from '../services/scheduler-service.js';
import { asyncHandler } from './async-handler.js';
import { sendOk } from './response.js';

export function createSchedulerRouter(service: SchedulerService): Router {
    const router = Router();

    router.get(
        '/',
        asyncHandler(async (_req, res) => {
            sendOk(res, service.status());
        }),
    );

    router.post(
        '/run',
        asyncHandler(async (_req, res) => {
            sendOk(res, await service.trigger());
        }),
    );

    return router;
}
