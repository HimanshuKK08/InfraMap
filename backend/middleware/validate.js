import AppError from '../utils/AppError.js';

// Checks parts of the request against Zod schemas, for example
// validate({ params: teamParams, body: loginBody }). Each part is replaced by
// the parsed result, which contains only the fields the schema lists.
export function validate(schemas) {
  return (req, res, next) => {
    const details = [];

    for (const [part, schema] of Object.entries(schemas)) {
      const result = schema.safeParse(req[part]);
      if (result.success) {
        req[part] = result.data;
      } else {
        for (const issue of result.error.issues) {
          details.push({
            field: issue.path.join('.') || part,
            message: issue.message,
          });
        }
      }
    }

    if (details.length > 0) {
      return next(new AppError(400, 'Validation failed', details));
    }
    next();
  };
}
